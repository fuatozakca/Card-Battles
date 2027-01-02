/* Card Battle — ekranlar ve Firebase bağlantısı */
(function () {
  "use strict";
  var L = window.CBLogic;
  var $ = function (id) { return document.getElementById(id); };
  var app = $("app");
  var params = new URLSearchParams(location.search);
  var ROOM = (params.get("r") || "").toUpperCase();
  var AS_TEACHER = params.get("t") === "1";
  var CID = (params.get("c") || "").toUpperCase(); // sınıf odası
  var LG = window.CBLeague, ART = window.CB_ART;
  var db = window.CB_DB; // Firebase ya da yerel deneme
  var state = null, tk = null, myId = null, lastTeam = "A", lastMove = 0;

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function rid(n) { var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function baseUrl() { return location.origin + location.pathname; }
  function q(s) { return baseUrl() + "?" + s + (/[?&]local=1/.test(location.search) ? "&local=1" : ""); }
  function classLink(id) { return q("c=" + id); }
  function studentLink() { return state && state.cls ? classLink(state.cls.id) : q("r=" + ROOM); }
  function myClasses() { try { return JSON.parse(lsGet("cb_classes") || "[]"); } catch (e) { return []; } }
  function saveClass(id, name) { var l = myClasses().filter(function (c) { return c.id !== id; }); l.unshift({ id: id, name: name }); lsSet("cb_classes", JSON.stringify(l)); }
  function splitNames(t) { var seen = {}; return t.split(/[,\n]/).map(function (x) { return x.trim().replace(/\s+/g, " ").slice(0, 24); }).filter(function (x) { var k = LG.norm(x); if (!k || seen[k]) return false; seen[k] = 1; return true; }); }
  function sid() { return "s_" + rid(8); }
  /* isimleri sınıf listesine ekler; listede olanı tekrar eklemez. cb(isim -> kimlik) */
  function addRoster(cid, names, cb) {
    var ids = {}, fresh = {}; names.forEach(function (n) { fresh[n] = sid(); });
    db.transaction("classes/" + cid + "/roster", function (r) {
      r = r || {}; names.forEach(function (n) { var k = LG.findName(r, n); if (!k) { k = fresh[n]; r[k] = { name: n }; } ids[n] = k; }); return r;
    }, function () { cb && cb(ids); });
  }

  /* ---------- veri katmanı ---------- */
  /* Duyduğunu kur: kurulan cümleler ayrı yerde durur, süre bitince hocanın ekranı toplar */
  var W = { key: null, v: {} }, wSeen = { key: null, at: 0, pick: [], sent: "", timer: null };
  function wKey() { return state && state.cur && state.cur.hear ? "h" + state.pos : null; }
  function wPath(k) { return "rooms/" + ROOM + "/w/" + k; }
  function wLeft() { return Math.max(0, Math.ceil(state.cur.hear.sec - (Date.now() - wSeen.at) / 1000)); }
  function wSend(t) { if (wSeen.key && myId && t !== wSeen.sent) { wSeen.sent = t; db.child(wPath(wSeen.key), myId, t); } }
  function wSync() { // her çizimden önce
    var k = wKey(), c = state && state.cur, open = !!(k && c.wopen && !state.ended);
    if (open && (wSeen.key !== k || wSeen.shut)) { /* yeni tur ya da "Geri al"dan sonra aynı kart: süre ve cümle baştan */
      var again = wSeen.key === k; clearInterval(wSeen.timer); wSeen = { key: k, at: Date.now(), pick: [], sent: "", timer: null }; if (again && myId) db.child(wPath(k), myId, "");
    }
    if (k && isTeacher() && W.key !== k) { W = { key: k, v: {} }; db.on(wPath(k), function (v) { if (W.key === k) W.v = v || {}; }); }
    if (open && !wSeen.timer) wSeen.timer = setInterval(function () {
      var c = state.cur; if (!c || !c.hear || !c.wopen) return;
      var e = $("wt"), past = (Date.now() - wSeen.at) / 1000; if (e) e.textContent = wLeft();
      if (past >= c.hear.sec && $("h-in")) $("h-in").classList.add("over");
      if (!isTeacher() || wSeen.lock) return;
      var all = c.hear.ls.every(function (p) { return !state.players[p] || state.players[p].gone || /^=/.test(W.v[p] || ""); }); // herkes gönderdiyse bekleme
      if (past >= c.hear.sec + 1.5 || (all && past > 2)) { wSeen.lock = true; act({ type: "lock" }); }
    }, 250);
    if (wSeen.timer && !open) { clearInterval(wSeen.timer); wSeen.timer = null; }
    if (wSeen.key && !open) wSeen.shut = true;
  }
  function act(action) {
    if (action.type !== "join" && action.type !== "no" && action.type !== "got" && !isTeacher()) { if (!(action.type === "draw" && myTurnToDraw())) return; }
    var turnAct = /^(draw|ok|no|half|foul|show|got)$/.test(action.type), at = state ? state.seq : null;
    if (turnAct && Date.now() - lastMove < 450) return; // çift dokunma
    if (turnAct) lastMove = Date.now();
    if (action.type === "lock") action.wr = W.key === wKey() ? W.v : {};
    if (action.type === "ok" && state && state.cur && bigAlt.indexOf(state.pos + "-" + state.cur.ids[0] + "-") === 0) action.said = L.answers(state.cards[state.cur.ids[0]].ans)[+bigAlt.split("-")[2] + 1]; // hocanın dokunduğu cümle
    if (action.type === "draw" && state && state.cur && state.cur.hear && state.cur.wopen) return;
    var before = state ? JSON.stringify(state) : null;
    db.transaction("rooms/" + ROOM + "/state", function (cur) {
      if (cur == null) return cur;
      var s = JSON.parse(cur);
      if (turnAct && s.seq !== at) return; // başka telefon önce bastı
      var n = L.reduce(s, action);
      return JSON.stringify(n);
    }, function (ok) {
      if (ok && before && isTeacher() && action.type !== "join" && action.type !== "lock") db.push("rooms/" + ROOM + "/hist", before);
    });
  }
  function undo() {
    db.lastChild("rooms/" + ROOM + "/hist", function (key, val) {
      if (!key) { toast("Geri alınacak bir şey yok."); return; }
      db.set("rooms/" + ROOM + "/state", val);
      db.remove("rooms/" + ROOM + "/hist/" + key);
    });
  }
  function isTeacher() { return AS_TEACHER && tk && (lsGet("cb_tk_" + ROOM) === tk || (state && state.cls && lsGet("cb_ck_" + state.cls.id) === tk)); }
  function myTurnToDraw() {
    if (!state || !state.started || state.ended || !myId) return false;
    if (state.cur && !state.cur.closed && state.cur.type !== "act") return false;
    var sim = L.reduce(state, { type: "draw" });
    return !!(sim.cur && owns(sim.cur.drawer));
  }
  function owns(pid) { var p = pid && state.players[pid]; return !!p && (pid === myId || p.host === myId); } // bu telefondan oynayan
  function guests() { return Object.keys(state.players).filter(function (p) { return state.players[p].host === myId && !state.players[p].gone; }); }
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
  function firstQ(key) { var d = window.CB_DECKS || {}, k = key || Object.keys(d)[0]; return k ? d[k].cards.filter(function (c) { return c.t !== "ACTION"; }).length : 0; }
  function cardsOf(list) { // cümleden kartı bul; desteden silinmiş ya da değişmişse atla
    var D = window.CB_DECKS || {}, by = {}; Object.keys(D).forEach(function (k) { D[k].cards.forEach(function (c) { if (c.ans && !L.isCrew(c) && !by[c.ans]) by[c.ans] = c; }); });
    return (list || []).map(function (a) { return by[a]; }).filter(Boolean);
  }
  function pickCards(cards, z, calm) {
    if (calm) { cards = cards.filter(function (c) { return !L.isCrew(c); }); z = { q: z.q, a: 0 }; } // tekrar modunda aksiyon ve ekip kartı yok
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
  if (!ROOM && CID) return classPage();
  if (!ROOM) return home();
  db.on("rooms/" + ROOM + "/tk", function (v) { tk = v; render(); if (clsOn) syncLeague(); });
  db.on("rooms/" + ROOM + "/state", function (v) {
    if (v == null) { app.innerHTML = '<h1>Oyun bulunamadı</h1><p>Kod: <b>' + esc(ROOM) + '</b>. Linki hocadan tekrar iste.</p>'; return; }
    state = JSON.parse(v); render();
    if (state.cls && !clsOn) watchClass(); else syncLeague();
  });
  var clsOn = false, roster = {}, lastSaved = null;
  function watchClass() {
    clsOn = true;
    db.on("classes/" + state.cls.id + "/roster", function (r) { roster = r || {}; if (!AS_TEACHER && $("jn")) $("jn").remove(); render(); });
    db.on("classes/" + state.cls.id + "/room", function (r) { if (r && r !== ROOM && !AS_TEACHER && (!state || state.ended)) location.replace(q("r=" + r)); });
    syncLeague();
  }
  /* oyun bitince sonucu sınıfın ligine yazar; "Geri al" ile oyun yeniden açılırsa kaydı siler */
  function syncLeague() {
    if (!state || !state.cls || !isTeacher()) return;
    var want = state.ended ? JSON.stringify(LG.result(state, window.CBTopic)) : "";
    if (want === lastSaved) return; lastSaved = want;
    db.transaction("classes/" + state.cls.id + "/games", function (g) { g = g || {}; if (want) g[ROOM] = JSON.parse(want); else delete g[ROOM]; return g; });
  }
  myId = lsGet("cb_me_" + ROOM);

  /* ---------- öğretmen: yeni oyun ---------- */
  function home() {
    var decks = window.CB_DECKS || {};
    var opts = Object.keys(decks).map(function (k) { return '<option value="' + esc(k) + '">' + esc(decks[k].title) + "</option>"; }).join("");
    var cl = myClasses();
    app.innerHTML =
      '<div class="hero">' + ART.DOUBLE + '<h1>Card Battle</h1></div>' +
      '<label for="cls">Sınıf</label><select id="cls">' + cl.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>"; }).join("") +
      '<option value="+">Yeni sınıf ekle</option><option value="">Sınıfsız, tek seferlik oyun</option></select>' +
      '<div id="newc"><label for="cn">Sınıfın adı</label><input id="cn" maxlength="40" autocomplete="off" placeholder="A2 hafta sonu"><label for="cr">Öğrenciler</label><textarea id="cr" rows="3" placeholder="Ali, Ece, Mert"></textarea><p class="mut small">Virgülle ayır. Sonra da ekleyebilirsin.</p></div>' +
      '<p id="cgo"></p>' +
      '<label for="deck">Deste</label><select id="deck">' + opts + "</select>" +
      '<label>Ne kadar sürsün?</label><div class="list">' + SIZES.map(function (z, i) { return '<button class="opt2' + (i === 1 ? " on" : "") + '" data-i="' + i + '"><b>' + z.name + '</b><span>' + Math.min(z.q, firstQ()) + ' soru, ' + z.time + '</span></button>'; }).join("") + '</div>' +
      '<label>Nasıl oynansın?</label><div class="pick"><button class="mod on" data-m="">Yarışma</button><button class="mod" data-m="1">Tekrar modu</button></div><p id="modp" class="mut small"></p>' +
      '<div id="tmb"><label>Kaç takım?</label><div class="pick"><button class="opt on" data-n="2">2 takım</button><button class="opt" data-n="3">3 takım</button><button class="opt" data-n="4">4 takım</button></div></div>' +
      '<button id="create" class="big">Yeni oyun aç</button>' + sign();
    $("deck").onchange = function () { var n = firstQ($("deck").value); Array.prototype.forEach.call(document.querySelectorAll(".opt2"), function (b) { var z = SIZES[+b.dataset.i]; b.querySelector("span").textContent = Math.min(z.q, n) + " soru, " + z.time; }); };
    var calm = false;
    function modUi() { $("tmb").style.display = calm ? "none" : ""; $("modp").textContent = calm ? "Takım ve puan yok. Bilemeyen doğru cümleyi okur, kart sonra yine ona gelir." : ""; }
    each(".mod", function (b) { calm = !!b.dataset.m; each(".mod", null, function (x) { x.classList.toggle("on", x === b); }); modUi(); });
    var nTeams = 2;
    Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (b) {
      b.onclick = function () { nTeams = +b.dataset.n; Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (x) { x.classList.toggle("on", x === b); }); };
    });
    var sizeI = 1;
    Array.prototype.forEach.call(document.querySelectorAll(".opt2"), function (b) {
      b.onclick = function () { sizeI = +b.dataset.i; Array.prototype.forEach.call(document.querySelectorAll(".opt2"), function (x) { x.classList.toggle("on", x === b); }); };
    });
    function clsUi() { var v = $("cls").value; $("newc").style.display = v === "+" ? "" : "none"; $("cgo").innerHTML = v && v !== "+" ? '<a href="' + esc(classLink(v)) + '">Dönem ligi ve öğrenci listesi</a>' : ""; }
    $("cls").onchange = clsUi; clsUi();
    $("create").onclick = function () {
      var v = $("cls").value;
      if (!v) return openRoom(null);
      if (v !== "+") return openRoom(cl.filter(function (c) { return c.id === v; })[0]);
      var nm = $("cn").value.trim(); if (!nm) { toast("Sınıfın adını yaz."); return; }
      var c = { id: rid(8), name: nm }, ck = rid(16);
      lsSet("cb_ck_" + c.id, ck); saveClass(c.id, nm);
      db.set("classes/" + c.id + "/info", { name: nm, tk: ck }, function () { var ns = splitNames($("cr").value); if (ns.length) addRoster(c.id, ns, function () { openRoom(c); }); else openRoom(c); });
    };
    function openRoom(cls) { // sınıfın önceki oyunlarında takılınan, günü gelmiş cümleler
      if (!cls) return make(null, []);
      var done = false, go = function (v) { if (done) return; done = true; make(cls, LG.due(v || {}, Date.now()).slice(0, 15)); };
      $("create").disabled = true; db.on("classes/" + cls.id + "/games", go); setTimeout(go, 5000);
    }
    function make(cls, back) {
      var k = $("deck").value, d0 = decks[k]; if (!d0) return;
      var mx = LG.mix(pickCards(d0.cards, SIZES[sizeI], calm), cardsOf(back)), d = { title: d0.title, cards: mx.cards };
      var code = rid(cls ? 6 : 4), key = (cls && lsGet("cb_ck_" + cls.id)) || rid(16);
      var s = L.newGame({ cards: d.cards, deckName: d.title + " · " + SIZES[sizeI].name, teams: calm ? ["A"] : ["A", "B", "C", "D"].slice(0, nTeams), calm: calm });
      s.back0 = back; s.rep = mx.rep; s.est = SIZES[sizeI].time; s.sizeI = sizeI; s.deckKey = k; s.fullQ = d0.cards.filter(function (c) { return c.t !== "ACTION"; }).length;
      s.at = Date.now(); if (cls) s.cls = { id: cls.id, name: cls.name };
      lsSet("cb_tk_" + code, key);
      db.set("rooms/" + code + "/tk", key);
      db.set("rooms/" + code + "/state", JSON.stringify(s), function () {
        var go = function () { location.href = q("r=" + code + "&t=1"); };
        if (cls) db.set("classes/" + cls.id + "/room", code, go); else go();
      });
    }
  }

  /* ---------- çizim ---------- */
  var fxPrev = null;
  function snap() {
    var c = state.cur, n = { key: state.pos + ":" + (c ? c.type : ""), pos: state.pos, ended: state.ended, closed: !!(c && c.closed), ans: c ? c.ans : null, ansTeam: c ? c.ansTeam : null, tries: c ? c.tries || 0 : 0, read: !!(c && c.read), ids: c && c.ids ? c.ids.join() : "", scores: {} };
    state.teamIds.forEach(function (t) { n.scores[t] = state.teams[t].score; }); return n;
  }
  function render() {
    wSync();
    if ($("h-in") && $("h-in").dataset.k === wKey() && state.cur.wopen) return; // cümle kurulurken ekran yenilenmesin
    var FX = window.CB_FX, p = fxPrev;
    try { FX.before(p, state); } catch (e) {}
    draw();
    try { if (state) { fxPrev = snap(); FX.after(p, fxPrev, state); } } catch (e) {}
    try { if (state && fxPrev) window.CB_SND.after(p, fxPrev, state); } catch (e) {}
  }
  function draw() {
    if (!state) return;
    document.body.classList.remove("myturn");
    document.body.setAttribute("data-table", nowTeam() || "N");
    if (state.cur && state.cur.type === "act" && !state.ended) document.body.setAttribute("data-act", state.cur.a); else document.body.removeAttribute("data-act");
    if (AS_TEACHER) { if (tk === null) return; if (!isTeacher()) { app.innerHTML = '<h1>Bu cihaz öğretmen cihazı değil</h1><p>Öğrenci olarak katılmak için: <a href="' + esc(studentLink()) + '">buraya bas</a>.</p>'; return; } return teacher(); }
    if (params.get("w") === "1") return watch();
    if (!myId || !state.players[myId]) { if ($("jn")) return; return joinForm(); } // yazarken form silinmesin
    student();
  }

  var TASK = { SITUATION: "Duruma uygun cümleyi kur", TRANSLATE: "İngilizcesini söyle", ASK: "Bu cevabın sorusunu sor", CHANGE: "Cümleyi değiştir", REPLY: "Arkadaşına cevap ver", REVIEW: "Eski konu: cümleyi kur" };
  function sign() { return ''; }
  /* tek yönerge satırı: karttaki ipucu kendi başına görevse o, değilse görev + ipucu */
  function taskLine(k) {
    var t = { SITUATION: "Cümleyi kur", REVIEW: "Cümleyi kur", TRANSLATE: "İngilizcesini söyle" }[k.t];
    if (!k.r) return t || TASK[k.t] || k.t;
    return t ? t + ": " + k.r : k.r;
  }
  var ACT_NAME = { STEAL: "CATCH" }; // ekranda görünen ad
  /* ekip kartı (TABOO, DRAW IT): kartı sadece anlatan ve hoca görür; kapanınca herkes */
  function crewHtml(c, forTeacher) {
    var k = state.cards[c.ids[0]], taboo = k.t === "TABOO", teller = !forTeacher && owns(c.tell) && (!guests().length || peek === state.pos), open = c.closed, see = open || forTeacher || teller, w = k.ans.replace(/[.?!]/g, "").split(" ").length;
    var task = open ? "" : teller || forTeacher ? (taboo ? "Kelimeyi İngilizce anlat" : "Tahtaya çiz. Konuşma, harf yazma!") : taboo ? "Kelime gizli" : "Cümle gizli";
    return '<div class="deck"><div class="card crew' + (open ? " done" : forTeacher ? " tch" : "") + '"><div class="frame"><div class="top h' + k.t + '">' + ART.head(k.t) + '<span class="pt">' + (c.own ? "+2" : "+1") + "</span></div>" +
      '<div class="crewn">' + (taboo ? "TABOO" : "DRAW IT") + "</div>" + (task ? '<div class="task">' + task + "</div>" : "") +
      '<div class="sit' + (see && k.s.length > 62 ? " long" : "") + (see ? "" : " soft") + '">' + (see ? esc(k.s) : taboo ? "Dinle ve tahmin et. Tahminini tam cümleyle söyle." : "Çizime bak ve cümleyi bul. Cümle " + w + " kelime.") + "</div>" +
      (taboo && see && !open ? '<div class="ban">Bu kelimeler yasak:</div><div class="hint no">' + k.h.split(" / ").map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      (open && taboo ? '<div class="ans"><small>Hep birlikte söyleyin</small><div>' + esc(k.ans) + "</div></div>" : open ? '<div class="ans"><small>Hep birlikte söyleyin</small></div>' : "") + "</div></div></div>";
  }
  var peek = null; // ortak telefonda gizli kartı anlatan kişi açtı mı
  var bigAlt = ""; // dokunup büyütülen cevap
  function ansHtml(ans, id, said) { // ilki büyük, öteki doğrular altında ince; dokununca büyür
    var a = L.answers(ans); if (said && a.indexOf(said) > 0) { a = a.slice(); a.splice(a.indexOf(said), 1); a.unshift(said); }
    return "<div>" + esc(a[0]) + "</div>" + (a.length > 1 ? '<div class="alts">' + a.slice(1).map(function (x, i) { var k = state.pos + "-" + id + "-" + i; return '<button class="alt' + (k === bigAlt ? " on" : "") + '" data-alt="' + k + '">' + esc(x) + "</button>"; }).join("") + "</div>" : "");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-alt]"); if (!b) return;
    bigAlt = bigAlt === b.dataset.alt ? "" : b.dataset.alt;
    Array.prototype.forEach.call(document.querySelectorAll("[data-alt]"), function (x) { x.classList.toggle("on", x.dataset.alt === bigAlt); });
  });
  function cardHtml(forTeacher) {
    var c = state.cur; if (!c) return state.started ? "" : '<div class="card hidden">İlk kart birazdan açılacak.</div>';
    if (c.type === "act") return '<div class="deck stage"><div class="card act ' + c.a + '"><div class="frame">' + (ART[c.a] || "") + '<b>' + (ACT_NAME[c.a] || c.a) + '</b><p>' + esc(c.text) + '<br>' + esc(pname(c.drawer)) + ' yeniden çekiyor.</p></div></div></div>';
    if (c.crew) return crewHtml(c, forTeacher);
    var pts = c.dbl ? (c.tries ? "+3" : "+4") : (c.tries ? "+1" : "+2");
    return c.ids.map(function (id, i) {
      var k = state.cards[id];
      return '<div class="deck"><div class="card' + ((c.closed && c.shown) || c.read ? " done" : forTeacher ? " tch" : "") + '"><div class="frame">' +
        '<div class="top h' + esc(k.t) + '">' + ART.head(k.t) + (c.calm ? (c.again ? '<span class="agn">Tekrar</span>' : "") : '<span class="pt">' + (c.dbl ? (i + 1) + "/2" : pts) + "</span>") + '</div><div class="task">' + esc(taskLine(k)) + '</div>' +
        '<div class="sit' + (k.s.length > 62 ? " long" : "") + '">' + esc(k.s) + '</div>' + (k.h ? '<div class="hint">' + k.h.split(" / ").map(function (w) { return "<span>" + esc(w) + "</span>"; }).join("") + '</div>' : "") +
        ((forTeacher || c.shown) ? '<div class="ans"><small>' + (c.read && !c.closed ? "Doğru cümle" : c.shown ? "Hep birlikte söyleyin" : (state.write && !c.dbl && !c.calm && !c.closed && L.answers(k.ans).length > 1 ? "Sadece sende. Alttakini dediyse ona dokun" : "Cevap (sadece sen görüyorsun)")) + '</small>' + ansHtml(k.ans, id, c.hear && c.hear.t) + "</div>" : "") +
        "</div></div></div>";
    }).join("");
  }
  function pname(pid) { return state.players[pid] ? state.players[pid].name : "—"; }
  function nowTeam() {
    var c = state.cur; if (!state.started || state.ended) return "";
    if (c && c.type === "q" && !c.closed) return c.ansTeam;
    var sim = L.reduce(state, { type: "draw" }); return sim.cur ? sim.cur.team : "";
  }
  function scoreHtml() {
    if (state.calm) return '<p class="calm">' + (state.started && !state.ended ? leftTxt() : "Tekrar modu") + "</p>";
    var n = nowTeam();
    var many = state.teamIds.length > 2;
    return '<div class="scores' + (many ? " many" : "") + '">' + state.teamIds.map(function (t) { return '<div class="sc t' + t + (t === n ? " now" : "") + '"><span>' + (many ? "" : "Team ") + t + '</span><b>' + state.teams[t].score + "</b></div>"; }).join("") + "</div>";
  }
  function listenTo(c) { // takımlı oyunda dinleyene
    var me = state.players[myId]; if (AS_TEACHER || !me || state.calm || !c || c.closed) return "";
    if (guests().some(function (p) { return state.players[p].team !== me.team; })) return "Dinle!";
    return c.ansTeam === me.team ? "Takım arkadaşını dinle!" : "Rakibini dinle!";
  }
  function whoLine() {
    var c = state.cur, ear = listenTo(c);
    if (state.ended) return "";
    if (c && c.hear && c.wopen) return '<div class="turn">' + esc(pname(c.ans)) + ' bildi! <b id="wt" class="wt">' + wLeft() + "</b><small>Diğerleri duyduğu cümleyi kuruyor.</small></div>";
    if (!state.started) return '<div class="turn">Oyun birazdan başlıyor</div>';
    var done = c && c.type === "q" && c.closed ? (c.res === "ok" ? esc(pname(c.ans)) + " bildi. " : c.calm ? (c.again < 2 ? "Bu cümle sonra yine gelecek. " : "Bu cümle tekrar listesine girdi. ") : "Cevap gösterildi. ") : "";
    if (!c || c.closed) return '<div class="turn">' + (done || "") + (nextDrawerName() ? '<small>Sıradaki kartı ' + esc(nextDrawerName()) + " çekecek.</small>" : "") + "</div>";
    if (c.read) return '<div class="turn">' + esc(pname(c.ans)) + " doğrusunu okuyor</div>";
    if (c.crew) return '<div class="turn">' + esc(pname(c.ans)) + " tahmin ediyor<small>" + (c.own ? esc(pname(c.tell)) + (state.cards[c.ids[0]].t === "TABOO" ? " anlatıyor." : " çiziyor.") + (AS_TEACHER && state.players[c.tell] && state.players[c.tell].noPhone ? " Kartı ona telefonundan göster." : "") : "Yeniden anlatmak yok.") + (ear ? " " + ear : "") + "</small></div>";
    return '<div class="turn">' + esc(pname(c.ans)) + " cevaplıyor" + (c.dbl ? "<small>" + (ear ? ear + " DOUBLE, " : "DOUBLE: iki kart birden, ") + (c.tries ? "+3" : "+4") + " puan</small>" : ear ? "<small>" + ear + (state.write ? " Bilirse cümlesini sen kuracaksın." : " Pas sana gelebilir.") + "</small>" : "") + "</div>";
  }

  function teacher() {
    var c = state.cur, s = state, btns = "";
    var oldNp = $("np"), npVal = oldNp ? oldNp.value : "", npFocus = oldNp && document.activeElement === oldNp, det = $("pls"), open = det ? det.open : !s.started;
    if (act.startedSeen !== s.started) { open = !s.started; act.startedSeen = s.started; }
    if (!s.started) btns = '<button id="b-start" class="big wide">Oyunu başlat</button>';
    else if (s.ended) btns = "";
    else if (c && c.hear && c.wopen) btns = '<button id="b-lock" class="big wide">Cevabı aç</button>';
    else if (!c || c.closed) btns = '<button id="b-draw" class="big wide">Kart çek</button>';
    else if (c.dbl && c.ans === c.drawer && c.tries === 0) btns = '<button id="b-ok" class="big g">İkisi de doğru</button><button id="b-no" class="big r">İlki yanlış</button><button id="b-half" class="big wide">Sadece ilki doğru</button><button id="b-show" class="sec">Cevabı herkese göster</button>';
    else if (c.dbl) btns = '<button id="b-ok" class="big g">İkisini de bildi</button><button id="b-no" class="big r">Bilemedi</button><button id="b-show" class="sec">Cevabı herkese göster</button>';
    else if (c.read) btns = '<button id="b-got" class="big g">Anladı</button><button id="b-lost" class="big r">Anlamadı</button>';
    else if (c.calm) btns = '<button id="b-ok" class="big g">Bildi</button><button id="b-no" class="big r">Bilemedi</button>';
    else if (c.crew && c.own) btns = '<button id="b-ok" class="big g">Bildi</button><button id="b-no" class="big r">Bilemedi</button><button id="b-foul" class="sec half">' + (s.cards[c.ids[0]].t === "TABOO" ? "Yasak kelime dedi" : "Çizerken konuştu") + '</button><button id="b-show" class="sec half">Cevabı göster</button>';
    else btns = '<button id="b-ok" class="big g">Bildi</button><button id="b-no" class="big r">Bilemedi</button>' + (s.write ? '<button id="b-oth" class="sec half">Bildi, cümlesi farklı</button><button id="b-show" class="sec half">Cevabı göster</button>' : '<button id="b-show" class="sec">Cevabı herkese göster</button>');
    var players = s.teamIds.map(function (t) {
      return '<div class="tcol"><h3>' + (s.calm ? "" : '<i class="dot t' + t + '"></i>Team ' + t) + "</h3>" + s.queue[t].map(function (p) { var P = s.players[p]; return '<div class="pl' + (P.gone ? " gone" : "") + '"><span>' + esc(P.name) + (P.host ? " (" + esc(pname(P.host)) + " ile)" : "") + (s.calm ? "" : ", " + P.score) + '</span><span class="plb">' + (s.calm ? "" : '<button class="mini" data-np="' + esc(p) + '">' + (P.noPhone ? "telefonsuz" : "telefonlu") + "</button>") + '<button class="mini" data-gone="' + esc(p) + '">' + (P.gone ? "geri" : "çıktı") + "</button></span></div>"; }).join("") + "</div>";
    }).join("");
    app.innerHTML =
      scoreHtml() + 
      (s.started ? "" : '<h2>Öğrenciler bu linkle katılır</h2>' + (s.cls ? '<p class="mut">Sınıfın sabit linki. Gruba bir kez at, her oyunda aynısı açılır.</p>' : "") + '<p id="lnk" style="overflow-wrap:anywhere">' + esc(studentLink()) + '</p><button class="big" id="b-copy">Linki kopyala</button>' + infoLine()) +
      (s.started ? whoLine() + cardHtml(true) : "") + '<div class="btns">' + btns + "</div>" + wroteHtml() +
      (s.started ? '<div class="row2"><button id="b-undo" class="sec">Geri al</button>' + (s.ended ? "" : '<span class="left">' + leftTxt() + "</span>") + (s.ended ? "" : '<button id="b-end" class="sec">Oyunu bitir</button>') + "</div>" : "") +
      (s.ended ? finalHtml() + needHtml() + '<p><a href="' + esc(q("")) + '">Yeni oyun aç</a></p>' : "") +
      '<details id="pls" class="sheet"' + (open ? " open" : "") + '><summary>Oyuncular (' + Object.keys(s.players).length + ')</summary><div class="tcols">' + players + '</div>' +
      '<p class="small mut">' + esc((s.cls ? s.cls.name + ", " : "") + s.deck) + ". Oda kodu " + esc(ROOM) + "</p>" + '<div class="sets"><button id="b-snd" class="mini">' + (window.CB_SND.on() ? "Ses açık" : "Ses kapalı") + "</button>" + (s.calm ? "" : '<button id="b-wm" class="mini">Dinleme turu ' + (s.write ? "açık" : "kapalı") + "</button>") + "</div>" + (s.calm ? "" : '<p class="small mut">Dinleme turu: biri bilince diğerleri duyduğu cümleyi kurar.</p>') + '<div class="add"><input id="np" placeholder="Telefonsuz öğrenci: Ali, Ece"><select id="nt"' + (s.calm ? ' style="display:none"' : "") + '>' + s.teamIds.map(function (t) { return "<option" + (t === lastTeam ? " selected" : "") + ">" + t + "</option>"; }).join("") + '</select><button id="b-add" class="mini">Ekle</button></div>' + rosterBtns() + '</details>';
    if (npVal) $("np").value = npVal; if (npFocus) $("np").focus();
    bind("b-start", function () { if (!Object.keys(s.players).length) { toast("Önce öğrenciler katılsın."); return; } act({ type: "start" }); });
    bind("b-draw", function () { act({ type: "draw" }); });
    bind("b-ok", function () { act({ type: "ok" }); });
    bind("b-oth", function () { act({ type: "ok", other: 1 }); });
    bind("b-half", function () { act({ type: "half" }); });
    bind("b-no", function () { act({ type: "no", by: "teacher" }); });
    bind("b-lock", function () { act({ type: "lock" }); });
    bind("b-wm", function () { act({ type: "wmode" }); });
    each("[data-np]", function (b) { act({ type: "phone", pid: b.dataset.np }); });
    bind("b-got", function () { act({ type: "got", yes: 1, by: "teacher" }); });
    bind("b-lost", function () { act({ type: "got", yes: 0, by: "teacher" }); });
    bind("b-foul", function () { act({ type: "foul" }); });
    bind("b-show", function () { act({ type: "show" }); });
    bind("b-undo", undo);
    bind("b-end", function () { if (confirmBox()) act({ type: "end" }); });
    bind("b-snd", function () { $("b-snd").textContent = window.CB_SND.toggle() ? "Ses açık" : "Ses kapalı"; });
    bind("b-need", function () { copy(needText(), "Liste kopyalandı."); });
    bind("b-copy", function () { copy(studentLink()); });
    $("nt").onchange = function () { lastTeam = $("nt").value; };
    bind("b-add", function () { var t = $("nt").value, names = $("np").value; lastTeam = t; $("np").value = ""; var ns = splitNames(names);
      if (s.cls) addRoster(s.cls.id, ns, function (ids) { ns.forEach(function (n) { act({ type: "join", pid: ids[n], name: n, team: t, noPhone: true }); }); });
      else ns.forEach(function (n) { act({ type: "join", pid: "np_" + rid(6), name: n, team: t, noPhone: true }); }); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-add]"), function (b) { b.onclick = function () { var t = $("nt").value; lastTeam = t; act({ type: "join", pid: b.dataset.add, name: roster[b.dataset.add].name, team: t, noPhone: true }); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rs]"), function (b) { b.onclick = function () { resize(+b.dataset.rs); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-gone]"), function (b) { b.onclick = function () { act({ type: "gone", pid: b.dataset.gone }); }; });
  }
  function rosterBtns() {
    if (!state.cls) return "";
    var rest = Object.keys(roster).filter(function (k) { return !state.players[k]; }).sort(function (a, b) { return roster[a].name.localeCompare(roster[b].name, "tr"); });
    return rest.length ? '<p class="small mut">Listeden henüz katılmayanlar. Telefonu yoksa adına bas, seçili takıma eklenir:</p><div class="names">' + rest.map(function (k) { return '<button data-add="' + esc(k) + '">' + esc(roster[k].name) + "</button>"; }).join("") + "</div>" : "";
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
    return '<h2>Deste</h2>' + btns + ((state.rep || []).length ? '<details class="sheet"><summary>Önceki derslerden ' + state.rep.length + ' cümle geri geldi</summary><p class="small mut">Sınıfın takıldığı cümleler. Oyunu uzatmaz, başka kartların yerine girer.</p>' + state.rep.map(function (a) { return '<div class="nd">' + esc(a.split(" / ")[0]) + "</div>"; }).join("") + "</details>" : "") + (np ? '<p>' + np + ' kişi katıldı. Kişi başı yaklaşık <b>' + (Math.round(per * 10) / 10) + '</b> kart düşer.</p>' : "") + warn;
  }
  function resize(i) {
    var d0 = (window.CB_DECKS || {})[state.deckKey]; if (!d0) return;
    var mx = LG.mix(pickCards(d0.cards, SIZES[i], state.calm), cardsOf(state.back0)), cards = mx.cards;
    db.transaction("rooms/" + ROOM + "/state", function (cur) {
      if (cur == null) return cur; var s = JSON.parse(cur); if (s.started) return cur;
      s.cards = cards.map(function (c) { c = Object.assign({}, c); delete c.alt; return c; }); s.rep = mx.rep; s.sizeI = i; s.est = SIZES[i].time; s.deck = d0.title + " · " + SIZES[i].name; return JSON.stringify(s);
    });
  }
  var endArmed = 0;
  function confirmBox() { var now = Date.now(); if (now - endArmed < 4000) return true; endArmed = now; var b = L.behind(state); toast((!state.calm && b.length && (!state.cur || state.cur.closed) ? "Team " + b.join(", ") + " 1 kart eksik çekti. " : "") + "Bitirmek için bir kez daha bas."); return false; }
  /* oyun sonu tekrar listesi. Öğrenci sadece kendininkini, hoca herkesinkini görür. */
  function needHtml(pid) {
    var all = LG.needs(state, window.CBTopic, pid).filter(function (r) { return r.n > r.ok; }), miss = {}, T = window.CBTopic;
    (state.log || []).forEach(function (l) { if (!l[2] && (!pid || l[0] === pid)) (miss[l[1]] = miss[l[1]] || {})[l[0]] = 1; });
    if (!all.length) return pid && !(state.log || []).some(function (l) { return l[0] === pid; }) ? "" : '<div class="sheet need"><h2>' + (pid ? "Sana özel tekrar" : "Tekrar listesi") + "</h2><p>" + (pid ? "Takıldığın cümle olmadı." : "Takılınan cümle olmadı.") + "</p></div>";
    var h = all.map(function (r) {
      var ids = Object.keys(miss).filter(function (id) { return T(state.cards[id]) === r.k; });
      return "<h3>" + esc(r.k) + '</h3><p class="small mut">' + r.n + " denemede " + (r.n - r.ok) + " kez bilinemedi</p>" + ids.map(function (id) {
        return '<div class="nd">' + esc(state.cards[id].ans.split(" / ")[0]) + (pid ? "" : "<small>" + Object.keys(miss[id]).map(function (p) { return esc(pname(p)); }).join(", ") + "</small>") + "</div>"; }).join("");
    }).join("");
    return pid ? '<div class="sheet need"><h2>Sana özel tekrar</h2><p class="small mut">Bu cümleleri evde sesli söyle.</p>' + h + "</div>" :
      '<details class="sheet need"' + (state.calm ? " open" : "") + "><summary>Tekrar listesi (" + Object.keys(miss).length + ' cümle)</summary><button class="big" id="b-need">Gruba atmak için kopyala</button><p class="small mut">Kopyada isim yazmaz.</p>' + h + "</details>";
  }
  function needText() {
    var T = window.CBTopic, by = {};
    (state.log || []).forEach(function (l) { if (!l[2]) { var c = state.cards[l[1]]; (by[T(c)] = by[T(c)] || {})[c.ans.split(" / ")[0]] = 1; } });
    return "Bugünün tekrar cümleleri:\n" + LG.needs(state, T).filter(function (r) { return by[r.k]; }).map(function (r) { return "\n" + r.k + "\n" + Object.keys(by[r.k]).map(function (x) { return "- " + x; }).join("\n"); }).join("\n");
  }
  function leftTxt() { var n = state.order.length - state.pos; if (state.calm) Object.keys(state.back || {}).forEach(function (p) { if (state.players[p] && !state.players[p].gone) n += state.back[p].length; }); return n ? n + " kart kaldı" : "Son kart"; }
  function bind(id, f) { var e = $(id); if (e) e.onclick = f; }
  function tr1(n) { return String(n).replace(".", ","); }
  function plTable(rows, games) {
    return '<table><tr><th>#</th><th>İsim</th>' + (games ? "<th>Oyun</th><th>Galibiyet</th>" : "") + '<th>Kart</th><th>Puan</th>' + (rows.lig ? "<th>Lig</th>" : "") + '</tr>' + rows.map(function (p) { return '<tr' + (p.rank > 1 ? "" : ' class="first"') + '><td>' + p.rank + '</td><td>' + (p.team ? '<i class="dot t' + p.team + '"></i>' : "") + esc(p.name) + "</td>" + (games ? "<td>" + p.games + "</td><td>" + (p.wins || 0) + "</td>" : "") + "<td>" + p.cards + "</td><td>" + tr1(rows.lig ? p.raw : p.score) + "</td>" + (rows.lig ? "<td>" + tr1(p.score) + "</td>" : "") + "</tr>"; }).join("") + "</table>";
  }
  function ranked(ps) { var w = LG.winner(state.teamIds.map(function (t) { return { id: t, score: state.teams[t].score }; })); ps.forEach(function (p) { p.wins = w && p.team === w ? 1 : 0; }); 
    var lp = LG.fair(state), un = ps.some(function (p) { return p.cards > 0 && lp[p.pid] !== p.score; }); // takımlar eşit değilse lig puanı da görünür
    if (un) ps.forEach(function (p) { p.raw = p.score; p.score = lp[p.pid] || 0; });
    var r = LG.rank(ps); r.lig = un; return r; }
  function ligTable(r) { return plTable(r) + (r.lig ? '<p class="small mut">Takımlar eşit değildi. Küçük takımda sıra daha sık gelir, lig puanı bunu dengeler.</p>' : ""); }
  function finalHtml() {
    if (state.calm) { var g = (state.log || []).filter(function (l) { return l[2]; }).length; return '<div class="win">Tekrar bitti!</div><p class="calm">' + g + " cümle doğru söylendi." + "</p>"; }
    var T = L.tables(state), tie = T.teams.length > 1 && T.teams[0].score === T.teams[1].score;
    return '<div class="win" style="color:' + (tie ? "inherit" : "var(--" + T.teams[0].id + ")") + '">' + (tie ? "Berabere!" : "Team " + T.teams[0].id + " kazandı!") + "</div>" + ligTable(ranked(T.players)) + (state.cls ? '<a class="big link" href="' + esc(classLink(state.cls.id) + "&l=1") + '">Dönem ligine bak</a>' : "") + sign();
  }

  function joinForm() {
    var teams = state.teamIds, cls = state.cls, meKey = cls ? "cb_cme_" + cls.id : "", me = cls ? lsGet(meKey) : null, pick = me && roster[me] ? me : null, other = false, warned = null;
    var ks = cls ? Object.keys(roster).sort(function (a, b) { return roster[a].name.localeCompare(roster[b].name, "tr"); }) : [];
    var team = teams[0], typed = "";
    if (pick && state.players[pick]) { myId = pick; lsSet("cb_me_" + ROOM, pick); return student(); } // aynı öğrenci geri geldi
    form();
    function form() {
      var list = ks.length && !other;
      app.innerHTML = '<div class="deck join"><div class="card"><div class="frame"><h1>Oyuna katıl</h1>' + (cls ? "<p>" + esc(cls.name) + "</p>" : "") +
        (list ? '<label>Adına bas</label><div class="names">' + ks.map(function (k) { return '<button data-p="' + esc(k) + '" class="' + (k === pick ? "on" : "") + (state.players[k] ? " in" : "") + '">' + esc(roster[k].name) + "</button>"; }).join("") + '<button id="oth" class="oth">+ Adımı ekle</button></div>'
          : '<label for="nm">Adın</label><input id="nm" maxlength="24" autocomplete="off" placeholder="Adını yaz">') +
        (state.calm ? "" : '<label>Takımın</label><div class="pick">' + teams.map(function (t) { return '<button class="opt' + (t === team ? " on" : "") + '" data-t="' + t + '">Team ' + t + "</button>"; }).join("") + "</div>") +
        '<button id="jn" class="big">Katıl</button></div></div></div>' + sign();
      if ($("nm")) { $("nm").value = typed; $("nm").oninput = function () { typed = $("nm").value; }; }
      bind("oth", function () { other = true; pick = null; form(); $("nm").focus(); });
      Array.prototype.forEach.call(document.querySelectorAll("[data-p]"), function (b) { b.onclick = function () {
        var k = b.dataset.p; if (state.players[k] && warned !== k) { warned = k; toast(roster[k].name + " zaten oyunda. Bu sensen bir daha bas."); return; } pick = k; form(); }; });
      Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (b) { b.onclick = function () { team = b.dataset.t; form(); }; });
      $("jn").onclick = function () {
        var n = typed.trim(); if (list ? !pick : !n) { toast(list ? "Önce adına bas." : "Adını yaz."); return; }
        if (!cls) return enter(lsGet("cb_me_" + ROOM) || ("p_" + rid(8)), n);
        if (list) return enter(pick, roster[pick].name);
        addRoster(cls.id, [n], function (ids) { enter(ids[n], n); });
      };
    }
    function enter(id, n) { myId = id; lsSet("cb_me_" + ROOM, id); if (cls) lsSet(meKey, id); act({ type: "join", pid: id, name: n, team: team, self: 1 }); }
  }

  /* ---------- sınıf odası: aktif oyun ya da dönem ligi ---------- */
  function classPage() {
    var info = null, live = null, games = {}, ros = {}, view = "all", LEAGUE = params.get("l") === "1", armed = null, asked = false;
    if (params.get("k")) { lsSet("cb_ck_" + CID, params.get("k")); }
    function mine() { return info && info.tk && lsGet("cb_ck_" + CID) === info.tk; }
    db.on("classes/" + CID + "/info", function (v) { info = v; if (mine()) { saveClass(CID, info.name); if (params.get("k")) history.replaceState(null, "", classLink(CID) + "&l=1"); } if (info && live && !mine() && !LEAGUE) return location.replace(q("r=" + live)); show(); });
    db.on("classes/" + CID + "/games", function (v) { games = v || {}; show(); });
    db.on("classes/" + CID + "/roster", function (v) { ros = v || {}; show(); });
    db.on("classes/" + CID + "/room", function (r) {
      if (!r || asked === r) return; asked = r;
      db.on("rooms/" + r + "/state", function (s) { if (asked !== r) return; var on = !!s && !JSON.parse(s).ended; if (on && !mine() && info && !LEAGUE) return location.replace(q("r=" + r)); if ((on ? r : null) !== live) { live = on ? r : null; show(); } });
    });
    function needTerm() { // dönem boyunca tekrar ihtiyacı; sadece hoca görür
      var gs = {}; LG.list(games).forEach(function (g) { if (view === "all" || LG.weekStart(g.at) === +view) gs[g.id] = g; });
      var line = function (r) { return esc(r.k) + " (" + r.n + " denemede " + (r.n - r.ok) + ")"; }, cls = LG.termNeeds(gs).slice(0, 5), op = $("ndt") && $("ndt").open;
      var ps = Object.keys(ros).map(function (k) { return { n: ros[k].name, t: LG.termNeeds(gs, k) }; }).filter(function (x) { return x.t.length; }).sort(function (a, b) { return a.n.localeCompare(b.n, "tr"); });
      if (!LG.list(games).some(function (g) { return (g.players || []).some(function (p) { return p.tops; }); })) return "";
      return '<details id="ndt" class="sheet"' + (op ? " open" : "") + "><summary>Tekrar ihtiyaçları</summary>" + (cls.length ? "<h3>Sınıf geneli</h3>" + cls.map(function (r) { return "<p>" + line(r) + "</p>"; }).join("") : "<p>Sınıfça takılınan bir konu yok.</p>") +
        ps.map(function (x) { return "<h3>" + esc(x.n) + "</h3><p>" + x.t.slice(0, 4).map(line).join("<br>") + "</p>"; }).join("") + '<p class="small mut">Bir konu, en az 2 kez ve denemelerin en az yarısında bilinemediyse burada çıkar. Hangi hatayı yaptığını göstermez. Öğrenciler bunu görmez.</p></details>';
    }
    function day(ms) { return new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }); }
    function show() {
      if (!info) { app.innerHTML = "<h1>Sınıf aranıyor</h1><p>Uzun sürerse linki hocadan tekrar iste.</p>"; return; }
      var ws = LG.weeks(games), wk = view === "all" ? null : +view, rows = LG.table(games, ros, wk), gl = LG.list(games).filter(function (g) { return wk == null || LG.weekStart(g.at) === wk; });
      var old = $("rn"), typed = old ? old.value : "", foc = old && document.activeElement === old, ro = $("ros") && $("ros").open;
      app.innerHTML = "<h1>" + esc(info.name) + "</h1>" + (live ? '<a class="big link" href="' + esc(q("r=" + live + (mine() ? "&t=1" : ""))) + '">Devam eden oyuna dön</a>' : "") + (mine() ? '<p><a href="' + esc(q("")) + '">Yeni oyun aç</a></p>' : '<p class="mut">Yeni oyun açılınca bu sayfa kendiliğinden oyuna geçer.</p>') +
        '<div class="tabs"><button data-v="all" class="' + (wk == null ? "on" : "") + '">Dönem</button>' + ws.map(function (w) { return '<button data-v="' + w + '" class="' + (w === wk ? "on" : "") + '">' + day(w) + " – " + day(w + 6.5 * 864e5) + "</button>"; }).join("") + "</div>" +
        (rows.length ? plTable(rows, true) + '<p class="small mut">Takımlar eşit değilse puan, takımdaki kişi sayısına göre dengelenir. Eşit puanda sırayla bakılır: daha az kart, takımının galibiyeti, takımının en iyisi olma sayısı.</p>' : "<p>Henüz biten oyun yok. İlk oyun bitince tablo burada açılır.</p>") +
        (gl.length ? "<h2>Oyunlar</h2>" + gl.map(function (g) { return '<div class="pl"><span>' + day(g.at) + ", " + esc(String(g.deck).split(" · ").slice(0, 2).join(" ")) + "<br><b>" + (g.calm ? "Tekrar modu" : (g.teams || []).map(function (t) { return "Team " + t.id + " " + t.score; }).join(", ")) + "</b></span>" + (mine() ? '<button class="mini" data-dg="' + esc(g.id) + '">' + (armed === g.id ? "Emin misin?" : "Sil") + "</button>" : "") + "</div>"; }).join("") : "") +
        (mine() ? needTerm() : "") +
        (mine() ? '<details id="ros" class="sheet"' + (ro ? " open" : "") + "><summary>Öğrenci listesi (" + Object.keys(ros).length + ")</summary>" + Object.keys(ros).sort(function (a, b) { return ros[a].name.localeCompare(ros[b].name, "tr"); }).map(function (k) { return '<div class="pl"><span>' + esc(ros[k].name) + '</span><button class="mini" data-rn="' + esc(k) + '">Adını düzelt</button><button class="mini" data-dr="' + esc(k) + '">' + (armed === k ? "Emin misin?" : "Çıkar") + "</button></div>"; }).join("") +
          '<div class="add"><input id="rn" placeholder="Yeni öğrenci: Ali, Ece"><button class="mini" id="ra">Ekle</button></div></details>' +
          '<h2>Linkler</h2><p>Öğrenci linki: gruba bir kez at, her oyunda aynısı açılır.</p><button class="big" id="lc">Öğrenci linkini kopyala</button><p style="margin-top:20px">Hoca linki: başka cihazdan yönetmek için. Kimseyle paylaşma.</p><button class="sec" id="lk">Hoca linkini kopyala</button>' : "");
      if (typed) $("rn").value = typed; if (foc && $("rn")) $("rn").focus();
      each("[data-v]", function (b) { view = b.dataset.v; show(); });
      each("[data-dg]", function (b) { var k = b.dataset.dg; if (armed !== k) { armed = k; return show(); } armed = null; db.transaction("classes/" + CID + "/games", function (g) { if (g) delete g[k]; return g; }); });
      each("[data-dr]", function (b) { var k = b.dataset.dr; if (armed !== k) { armed = k; return show(); } armed = null; db.transaction("classes/" + CID + "/roster", function (r) { if (r) delete r[k]; return r; }); });
      each("[data-rn]", function (b) { var k = b.dataset.rn, n = prompt("Yeni adı", ros[k].name); if (n && n.trim()) db.transaction("classes/" + CID + "/roster", function (r) { if (r && r[k]) r[k].name = n.trim().slice(0, 24); return r; }); });
      bind("ra", function () { var ns = splitNames($("rn").value); $("rn").value = ""; if (ns.length) addRoster(CID, ns); });
      bind("lc", function () { copy(classLink(CID)); }); bind("lk", function () { copy(classLink(CID) + "&k=" + info.tk); });
    }
  }
  function each(sel, f, now) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (b) { if (now) now(b); else b.onclick = function () { f(b); }; }); }
  function copy(t, msg) { try { navigator.clipboard.writeText(t).then(function () { toast(msg || "Link kopyalandı."); }, function () { prompt("Linki kopyala:", t); }); } catch (e) { prompt("Linki kopyala:", t); } }

  function watch() {
    var T = L.tables(state);
    app.innerHTML = scoreHtml() + (state.ended ? finalHtml() : whoLine() + cardHtml(false) + (state.started ? '<p class="me">' + leftTxt() + "</p>" : "") + (state.calm ? "" : "<h2>Bireysel</h2>" + ligTable(ranked(T.players))));
  }
  function wroteHtml() { // hoca: dinleme turunun sonucu
    var c = state.cur; if (!c || !c.wr || state.ended) return "";
    var ks = Object.keys(c.wr), bad = ks.filter(function (p) { return !c.wr[p].ok; }); if (!ks.length) return "";
    return '<div class="sheet wrote"><b>' + ks.length + " kişiden " + (ks.length - bad.length) + " doğru kurdu</b>" + (bad.length ? "<p>Kaçıran: " + bad.map(function (p) { return esc(pname(p)) + (c.wr[p].cut ? " (−1)" : ""); }).join(", ") + "</p>" : "") + "</div>";
  }
  function myWrote() { // öğrenci: kendi cümlesi
    var c = state.cur, w = c && c.wr && c.wr[myId]; if (!w) return "";
    if (w.ok) return '<p class="mw"><b>Doğru duydun!</b></p>';
    return '<p class="mw"><b>' + (w.t ? "Karşılaştır:</b> sen şunu kurdun<br>" + esc(w.t) : "Bu cümleyi kaçırdın.</b>") + (w.n ? '<small>' + (w.n === 4 ? "4 kaçırma oldu" + (w.cut ? ", −1 puan." : ".") : "4 kaçırma −1 puan. Sende " + w.n + ".") + "</small>" : "") + "</p>";
  }
  /* Duyduğunu kur ekranı */
  function hearBox() {
    return '<div class="turn">Duyduğunu kur! <b id="wt" class="wt">' + wLeft() + '</b></div><div class="card hcard" id="h-in" data-k="' + wKey() + '"><p>Duyduğun cümlenin kelimelerine sırayla dokun. İki kelime fazla.</p><div id="h-out" class="hout"></div><div id="h-bank" class="hbank"></div><button id="h-go" class="big">Gönder</button></div>';
  }
  function hearPaint() {
    var h = state.cur.hear, ch = L.chips(h.t, state.cards[state.cur.ids[0]].h, state.pos), P = wSeen.pick, text = P.map(function (i) { return ch[i]; }).join(" "), done = !!wSeen.done, right = done && L.same1(text, h.t);
    $("h-out").innerHTML = P.length ? P.map(function (i, n) { return '<button data-x="' + n + '">' + esc(ch[i]) + "</button>"; }).join("") : "<i>Cümle burada oluşacak</i>";
    $("h-bank").innerHTML = ch.map(function (w, i) { return '<button data-i="' + i + '"' + (P.indexOf(i) >= 0 ? ' class="off" disabled' : "") + ">" + esc(w) + "</button>"; }).join("");
    $("h-in").classList.toggle("ok", right); $("h-in").classList.toggle("bad", done && !right); $("h-in").classList.toggle("sent", done);
    wSend((done ? "=" : "") + text); // "=": gönderdi. Süre biterse o ana kadar kurduğu sayılır
    var go = $("h-go"); go.disabled = done || !P.length; go.textContent = done ? (right ? "Doğru duydun!" : "Olmadı. Cevap birazdan") : "Gönder";
    go.onclick = function () { if (!stop()) { wSeen.done = true; hearPaint(); } };
    var stop = function () { return done || $("h-in").classList.contains("over"); };
    each("[data-i]", function (b) { if (!stop()) { P.push(+b.dataset.i); hearPaint(); } });
    each("[data-x]", function (b) { if (!stop()) { P.splice(+b.dataset.x, 1); hearPaint(); } });
  }
  function nextPass() { // bu kart bilinmezse sıra kime geçer
    var c = state.cur; if (!c || c.type !== "q" || c.closed) return null;
    var n = L.reduce(state, { type: "no", by: "teacher" }); return n.cur && n.cur.ans;
  }
  /* aynı telefondan oynayacak arkadaşlar: kaç kişi olursa, hangi takımdan olursa */
  var gOpen = false, gText = "", gTeam = null;
  function guestBox(me) {
    if (state.started || me.host) return ""; // oyun sırasında geç geleni hoca ekler
    var rest = state.cls ? Object.keys(roster).filter(function (k) { return !state.players[k]; }).sort(function (a, b) { return roster[a].name.localeCompare(roster[b].name, "tr"); }) : []; gTeam = gTeam || me.team;
    return '<details class="sheet gbox" id="gb"' + (gOpen ? " open" : "") + "><summary>Bu telefondan başkası da oynasın</summary>" + (state.calm ? "" : '<div class="pick">' + state.teamIds.map(function (t) { return '<button class="opt' + (t === gTeam ? " on" : "") + '" data-gt="' + t + '">Team ' + t + "</button>"; }).join("") + "</div>") +
      (rest.length ? '<div class="names">' + rest.map(function (k) { return '<button data-ga="' + esc(k) + '">' + esc(roster[k].name) + "</button>"; }).join("") + "</div>" : "") + '<div class="add"><input id="gn" placeholder="İsimler: Ali, Ece" value="' + esc(gText) + '"><button id="g-add" class="mini">Ekle</button></div></details>';
  }
  function guestBind() {
    var d = $("gb"); if (!d) return; var go = function (id, n) { act({ type: "join", pid: id, name: n, team: gTeam, noPhone: true, host: myId }); };
    d.ontoggle = function () { gOpen = d.open; }; $("gn").oninput = function () { gText = $("gn").value; };
    each("[data-gt]", function (b) { gTeam = b.dataset.gt; each("[data-gt]", null, function (x) { x.classList.toggle("on", x === b); }); });
    each("[data-ga]", function (b) { go(b.dataset.ga, roster[b.dataset.ga].name); });
    bind("g-add", function () { var ns = splitNames(gText); gText = ""; $("gn").value = ""; if (!ns.length) return toast("Önce isim yaz.");
      if (state.cls) addRoster(state.cls.id, ns, function (ids) { ns.forEach(function (n) { if (state.players[ids[n]]) toast(n + " zaten oyunda."); else go(ids[n], n); }); }); else ns.forEach(function (n) { go("np_" + rid(6), n); }); });
  }
  function student() {
    var c = state.cur, me = state.players[myId], on = c && c.type === "q" && !c.closed, G = guests(), tell = on && c.crew && c.own && owns(c.tell), mine = on && !tell && owns(c.ans);
    var drawMe = myTurnToDraw(), taboo = on && c.crew && state.cards[c.ids[0]].t === "TABOO", cover = tell && G.length && peek !== state.pos;
    if (c && c.hear && c.wopen && !state.ended && c.hear.ls.indexOf(myId) >= 0) { app.innerHTML = hearBox() + (G.length ? '<p class="me">Telefonu ortaya koyun, birlikte kurun.</p>' : ""); hearPaint(); return; }
    var who = tell ? c.tell : mine ? c.ans : drawMe ? L.reduce(state, { type: "draw" }).cur.drawer : null, hey = G.length && who ? esc(pname(who)) + ", sıra sende!" : "Sıra sende!";
    document.body.classList.toggle("myturn", !!(mine || drawMe || tell));
    document.body.style.setProperty("--turn", "var(--" + (who ? state.players[who] : me).team + ")");
    var line = cover ? '<div class="turn">' + hey + "<small>Telefonu al, sonra kartı aç. Kimseye gösterme.</small></div>" :
      tell ? '<div class="turn">' + hey + "<small>Kimseye gösterme. " + esc(pname(c.ans)) + " tahmin ediyor.</small></div>" :
      mine && c.read ? '<div class="turn">Doğrusu bu<small>Cümleyi sesli oku.</small></div>' :
      mine ? '<div class="turn">' + hey + "<small>" + (c.crew ? (taboo ? "Kelimeyi tahmin et." : "Çizilen cümleyi söyle.") : c.dbl ? "DOUBLE! İki kartı da bil, " + (c.tries ? 3 : 4) + " puan al." : "Kartı sesli oku, tam cümleyle cevap ver.") + "</small></div>" :
      drawMe ? '<div class="turn">' + hey + "<small>Kartını çek.</small></div>" : whoLine();
    var np = on && !c.calm && !mine && !tell && nextPass(), ready = np && owns(np);
    app.innerHTML = scoreHtml() +
      (state.ended ? finalHtml() + needHtml(myId) : line + (drawMe ? '<button id="s-draw" class="big" style="margin-bottom:16px">Kart çek</button>' : "") + cardHtml(false) + (cover ? '<button id="s-peek" class="big">Kartı aç</button>' : "") + (mine && c.read ? '<button id="s-got" class="big">Anladım</button><button id="s-lost" class="sec lost">Anlamadım, tekrar gelsin</button>' : mine ? '<button id="s-no" class="big">' + (c.calm || L.duel(state) ? "Bilemedim, doğrusunu göster" : "Bilemedim, sıradakine geçsin") + "</button>" : "") +
      myWrote() + (ready ? '<p class="ready">' + (G.length ? esc(pname(np)) + ", hazır ol. Bilemezse sıra sende." : "Hazır ol, bilemezse sıra sende.") + "</p>" : "")) + '<p class="me"><b>' + esc(me.name) + "</b>" + (state.calm ? "" : ", Team " + esc(me.team) + ", " + me.score + " puan") + "</p>" + (G.length ? '<p class="me gst">' + G.map(function (p) { var P = state.players[p]; return "<b>" + esc(P.name) + "</b>" + (state.calm ? "" : ", Team " + P.team + ", " + P.score + " puan"); }).join("<br>") + "</p>" : "") + guestBox(me);
    guestBind(me);
    bind("s-peek", function () { peek = state.pos; render(); });
    bind("s-draw", function () { act({ type: "draw" }); });
    bind("s-got", function () { act({ type: "got", yes: 1, by: state.cur.ans }); });
    bind("s-lost", function () { act({ type: "got", yes: 0, by: state.cur.ans }); });
    bind("s-no", function () { act({ type: "no", by: state.cur.ans }); });
  }
})();
