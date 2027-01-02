/* Card Battle — oyun mantığı (saf fonksiyonlar). Tarayıcıda ve node'da çalışır. */
(function (root) {
  "use strict";
  var ACTION_TEXT = {
    STEAL: "Rakip takımdan 1 puan alırsınız.",
    GIFT: "Takımınıza 1 puan hediye!",
    OOPS: "Rakip takıma 1 puan verirsiniz.",
    DOUBLE: "2 kart birden! İkisini de doğru söylersen 4 puan."
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n, rng) { return Math.floor((rng || Math.random)() * n); }

  function shuffleDeck(cards, rng) {
    var idx = cards.map(function (_, i) { return i; });
    for (var t = 0; t < 400; t++) {
      for (var i = idx.length - 1; i > 0; i--) { var j = rnd(i + 1, rng); var x = idx[i]; idx[i] = idx[j]; idx[j] = x; }
      if (deckOk(cards, idx)) return idx;
    }
    return idx;
  }
  function isAct(c) { return c && c.t === "ACTION"; }
  function isCrew(c) { return c && (c.t === "TABOO" || c.t === "DRAW"); } // ekip kartı: kartı sadece anlatan ve hoca görür
  function deckOk(cards, idx) {
    var n = idx.length, run = 0;
    if (n && isAct(cards[idx[n - 1]])) return false;                     // son kart aksiyon olmaz
    for (var i = 0; i < n; i++) {
      var c = cards[idx[i]];
      run = isAct(c) ? run + 1 : 0; if (run > 2) return false;            // üst üste en fazla 2 aksiyon
      if (isAct(c) && c.a === "DOUBLE" && i > n - 4) return false;        // DOUBLE sona gelmez
    }
    return true;
  }

  function newGame(opts) {
    var teams = {}, ids = opts.teams || ["A", "B"];
    ids.forEach(function (id) { teams[id] = { score: 0 }; });
    var q = {}; ids.forEach(function (id) { q[id] = []; });
    return {
      v: 1, deck: opts.deckName || "", cards: opts.cards.map(function (c) { if (!c.alt) return c; c = clone(c); delete c.alt; return c; }), order: [], pos: 0,
      teamIds: ids, teams: teams, players: {}, queue: q,
      drawPtr: zero(ids), passPtr: zero(ids), turn: 0,
      drawn: zero(ids), calm: !!opts.calm, write: !opts.calm && opts.write !== false, qn: zero(ids), back: {}, log: [], started: false, ended: false, cur: null, redraw: null, seq: 0
    };
  }
  function zero(ids) { var o = {}; ids.forEach(function (i) { o[i] = 0; }); return o; }

  function activeIn(s, team) { return s.queue[team].filter(function (p) { return s.players[p] && !s.players[p].gone; }); }
  function nextFrom(s, team, ptrName) {
    var list = s.queue[team]; if (!list.length) return null;
    for (var k = 0; k < list.length; k++) {
      var i = (s[ptrName][team] + k) % list.length, p = list[i];
      if (s.players[p] && !s.players[p].gone) { s[ptrName][team] = i + 1; return p; }
    }
    return null;
  }
  function teamsWithPlayers(s) { return s.teamIds.filter(function (t) { return activeIn(s, t).length > 0; }); }

  var A = {};
  A.join = function (s, a) {
    if (!a.name) return s;
    if (s.players[a.pid]) { var p = s.players[a.pid]; if (a.team && a.team !== p.team) { s.queue[p.team] = s.queue[p.team].filter(function (x) { return x !== a.pid; }); s.queue[a.team].push(a.pid); p.team = a.team; } p.name = a.name; p.gone = false; return s; }
    var team = a.team && s.teams[a.team] ? a.team : s.teamIds[0];
    s.players[a.pid] = { name: String(a.name).slice(0, 24), team: team, score: 0, cards: 0, gone: false, noPhone: !!a.noPhone };
    s.queue[team].push(a.pid);
    return s;
  };
  A.gone = function (s, a) { if (s.players[a.pid]) s.players[a.pid].gone = !s.players[a.pid].gone; return s; };
  A.start = function (s, a) {
    s.order = shuffleDeck(s.cards, a.rng); s.pos = 0; s.started = true;
    var t = teamsWithPlayers(s); s.turn = t.length ? s.teamIds.indexOf(t[rnd(t.length, a.rng)]) : 0; // kurayla başlayan takım
    return s;
  };
  function nextCard(s, wantQuestion) {
    for (var i = s.pos; i < s.order.length; i++) {
      var c = s.cards[s.order[i]];
      if (!wantQuestion || (!isAct(c) && !isCrew(c))) { var id = s.order.splice(i, 1)[0]; s.order.splice(s.pos, 0, id); s.pos++; return id; }
    }
    return null;
  }
  /* deneme kaydı: kim, hangi kart, bildi mi. Ekip kartları konuyu ölçmez, yazılmaz. */
  function note(s, pid, id, ok) { if (pid && id != null && !isCrew(s.cards[id])) (s.log = s.log || []).push([pid, id, ok ? 1 : 0]); }
  /* Tekrar modu: puan ve rakip yok. Bilemeyen doğru cümleyi okur; kart sonra yine ona gelir. */
  function calmDraw(s) {
    var list = activeIn(s, s.teamIds[0]), pid = null, id = null, k; if (!list.length) return s;
    s.back = s.back || {};
    for (k = 0; k < list.length && id === null; k++) {
      pid = nextFrom(s, s.teamIds[0], "drawPtr"); var b = s.back[pid] || [], due = -1, more = s.pos < s.order.length;
      b.forEach(function (x, i) { x.w -= 1; if (due < 0 && (x.w <= 0 || !more)) due = i; });
      if (due >= 0) { id = b[due].id; var again = b[due].n; b.splice(due, 1); if (b.length) s.back[pid] = b; else delete s.back[pid]; }
      else if (more) { id = nextCard(s, true); again = 0; }
    }
    if (id === null) { s.ended = true; s.cur = null; return s; }
    s.cur = { type: "q", calm: true, again: again, ids: [id], dbl: false, drawer: pid, team: s.teamIds[0], ans: pid, ansTeam: s.teamIds[0], tries: 0, passIdx: 0, closed: false, shown: false, read: false, res: "" };
    count(s, pid); return s;
  }
  A.got = function (s, a) {           // doğru cümleyi okudu: anladım / anlamadım
    var c = s.cur; if (!c || !c.calm || !c.read || c.closed) return s;
    if (a.by && a.by !== "teacher" && a.by !== c.ans) return s;
    if (c.again < 2) (s.back[c.ans] = s.back[c.ans] || []).push({ id: c.ids[0], n: c.again + 1, w: a.yes ? 2 : 1 }); // anlamadıysa bir sonraki turunda, anladıysa iki tur sonra
    close(s, a.yes ? "got" : "lost"); return s;
  };
  A.draw = function (s) {
    if (!s.started || s.ended) return s;
    if (s.cur && !s.cur.closed && s.cur.type !== "act") return s;
    if (s.calm) return calmDraw(s);
    var team, drawer;
    if (s.redraw) { team = s.redraw.team; drawer = s.redraw.pid; s.redraw = null; }
    else {
      var tw = teamsWithPlayers(s); if (!tw.length) return s;
      for (var k = 0; k < s.teamIds.length; k++) { team = s.teamIds[(s.turn + k) % s.teamIds.length]; if (tw.indexOf(team) >= 0) { s.turn = (s.turn + k) % s.teamIds.length; break; } }
      drawer = nextFrom(s, team, "drawPtr");
    }
    var id = nextCard(s, false), c = s.cards[id];
    while (id !== null && isCrew(c) && !crewOk(s, team, drawer)) { id = nextCard(s, false); c = s.cards[id]; } // takım arkadaşı yoksa ekip kartı geçilir
    if (id === null) { s.ended = true; s.cur = null; return s; }
    if (isAct(c) && c.a !== "DOUBLE") {
      var opp = otherTeams(s, team);
      if (c.a === "GIFT") s.teams[team].score += 1;
      var text = ACTION_TEXT[c.a], many = opp.length > 1, v;
      if (c.a === "STEAL" && opp.length) { v = pickRichest(s, opp); if (s.teams[v].score > 0) { s.teams[v].score -= 1; s.teams[team].score += 1; if (many) text = "Team " + v + FROM[v] + " 1 puan aldınız."; } else text = "Rakipte puan yok, boşa gitti."; }
      if (c.a === "OOPS" && opp.length) { if (s.teams[team].score > 0) { v = pickPoorest(s, opp); s.teams[team].score -= 1; s.teams[v].score += 1; if (many) text = "Team " + v + TO[v] + " 1 puan verdiniz."; } else text = "Takımınızın puanı yok, boşa gitti."; }
      s.cur = { type: "act", a: c.a, text: text, team: team, drawer: drawer, closed: true };
      s.redraw = { team: team, pid: drawer };
      return s;
    }
    if (isAct(c) && c.a === "DOUBLE") {
      var i1 = nextCard(s, true), i2 = nextCard(s, true);
      if (i1 === null || i2 === null) { s.cur = { type: "act", a: "DOUBLE", text: "Destede yeterli kart yok, normal devam.", team: team, drawer: drawer, closed: true }; s.redraw = { team: team, pid: drawer }; return s; }
      s.cur = { type: "q", ids: [i1, i2], dbl: true, firstOk: null, drawer: drawer, team: team, ans: drawer, ansTeam: team, tries: 0, passIdx: 0, closed: false, shown: false, res: "" };
      drew(s, team); count(s, drawer); return s;
    }
    drew(s, team);
    if (isCrew(c)) {
      s.cur = { type: "q", crew: true, own: true, tell: drawer, guessed: [], ids: [id], dbl: false, drawer: drawer, team: team, ans: null, ansTeam: team, tries: 0, passIdx: 0, closed: false, shown: false, res: "" };
      count(s, drawer); return ownGuess(s);
    }
    s.cur = { type: "q", ids: [id], dbl: false, drawer: drawer, team: team, ans: drawer, ansTeam: team, tries: 0, passIdx: 0, closed: false, shown: false, res: "" };
    if (!s.qn || typeof s.qn !== "object") s.qn = zero(s.teamIds);
    s.qn[team] = (s.qn[team] || 0) + 1; // her takımın kendi kartlarında bir yaz, bir yazma; yoksa yazma hep aynı takımın sırasına denk gelir
    if (s.write && (s.qn[team] + s.teamIds.indexOf(team)) % 2 === 0 && !duel(s)) { s.cur.write = true; s.cur.wopen = true; s.cur.hard = c.ans.split(" / ")[0].split(" ").length >= 8; } // iki soru kartında bir herkes yazar
    count(s, drawer);
    return s;
  };
  /* Yazma: sırası olmayanlar cümleyi 20 sn içinde yazar. Her 4 doğru yazım 1 bireysel puan; takıma yazılmaz. */
  function norm(t) {
    return " " + String(t || "").replace(/[\u2018\u2019`\u00b4]/g, "'").replace(/\u0130|\u0131/g, "i").toLowerCase()
      .replace(/\b(can|don|doesn|didn|isn|aren|wasn|weren|haven|hasn|needn|mustn|shouldn|couldn|won)t\b/g, "$1't").replace(/\bim\b/g, "i'm").replace(/\bthats\b/g, "that's")
      .replace(/\bcan't\b|\bcan not\b/g, "cannot").replace(/\bwon't\b/g, "will not").replace(/n't\b/g, " not").replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ll\b/g, " will").replace(/'ve\b/g, " have").replace(/'s\b/g, " is")
      .replace(/[^a-z0-9]+/g, " ").trim() + " ";
  }
  function same(t, ans) { var n = norm(t); return n.trim() !== "" && all(ans).some(function (x) { return norm(x) === n; }); }
  /* Cevap + desteye yazılmış öteki doğrular. Oyun verisine konmaz (her hamlede telefona inmesin), desteden bulunur. */
  var ALT = null;
  function all(ans) {
    if (!ALT) { ALT = {}; var D = root.CB_DECKS || {}; Object.keys(D).forEach(function (k) { D[k].cards.forEach(function (c) { if (c.alt) ALT[c.ans] = c.alt; }); }); }
    return String(ans).split(" / ").concat(ALT[ans] || []);
  }
  function wrote(s, pid) { var P = s.players[pid]; if (s.cur.hard) { P.score += 1; P.ws = (P.ws || 0) + 1; return; } // zor soru (uzun cümle): doğru yazana direkt 1
    P.wn = (P.wn || 0) + 1; if (P.wn % 4 === 0) { P.score += 1; P.ws = (P.ws || 0) + 1; } }
  function settle(s, wr) {
    var c = s.cur, id = c.ids[0]; c.wopen = false; c.wr = {};
    Object.keys(wr || {}).forEach(function (pid) {
      var t = String(wr[pid] || "").trim().slice(0, 160); if (!t || !s.players[pid] || pid === c.drawer) return;
      var ok = same(t, s.cards[id].ans); c.wr[pid] = { t: t, ok: ok }; note(s, pid, id, ok); if (ok) wrote(s, pid);
    });
  }
  A.lock = function (s) { if (s.cur && s.cur.wopen) s.cur.wopen = false; return s; };
  A.wmode = function (s) { s.write = !s.write; if (!s.write && s.cur && s.cur.wopen) s.cur.wopen = false; return s; };
  A.accept = function (s, a) {        // hoca: başka doğru cümle ya da kâğıda yazan
    var c = s.cur; if (!c || !c.wr || !s.players[a.pid] || a.pid === c.drawer) return s;
    var w = c.wr[a.pid]; if (w && w.ok) return s;
    if (w) { w.ok = true; for (var i = s.log.length - 1; i >= 0; i--) if (s.log[i][0] === a.pid && s.log[i][1] === c.ids[0]) { s.log[i][2] = 1; break; } }
    else { c.wr[a.pid] = { t: "", ok: true }; note(s, a.pid, c.ids[0], 1); }
    wrote(s, a.pid); return s;
  };
  var FROM = { A: "'dan", B: "'den", C: "'den", D: "'den" }, TO = { A: "'ya", B: "'ye", C: "'ye", D: "'ye" };
  function drew(s, team) { s.drawn = s.drawn || zero(s.teamIds); s.drawn[team] = (s.drawn[team] || 0) + 1; }
  function crewOk(s, team, drawer) { return activeIn(s, team).some(function (p) { return p !== drawer; }); }
  // ekip kartı: anlatanın takımında herkesin 1 tahmin hakkı, pas sırasıyla; biterse rakiplere geçer
  function ownGuess(s) {
    var c = s.cur, left = activeIn(s, c.team).filter(function (p) { return p !== c.tell && c.guessed.indexOf(p) < 0; }), n = s.queue[c.team].length;
    if (!left.length) { c.own = false; return passOn(s); }
    for (var k = 0; k <= n; k++) { var p = nextFrom(s, c.team, "passPtr"); if (left.indexOf(p) >= 0) break; }
    if (left.indexOf(p) < 0) p = left[0];
    c.guessed.push(p); c.ans = p; c.ansTeam = c.team; c.tries += 1; count(s, p); return s;
  }
  function count(s, pid) { if (s.players[pid]) s.players[pid].cards += 1; }
  function otherTeams(s, team) { return teamsWithPlayers(s).filter(function (t) { return t !== team; }); }
  function pickRichest(s, ts) { return ts.slice().sort(function (a, b) { return s.teams[b].score - s.teams[a].score; })[0]; }
  function pickPoorest(s, ts) { return ts.slice().sort(function (a, b) { return s.teams[a].score - s.teams[b].score; })[0]; }
  function award(s, pid, ind, team) { if (s.players[pid]) s.players[pid].score += ind; s.teams[s.players[pid] ? s.players[pid].team : team].score += team === 0 ? 0 : team; }
  function close(s, res) { s.cur.closed = true; s.cur.shown = true; s.cur.res = res; s.turn = (s.teamIds.indexOf(s.cur.team) + 1) % s.teamIds.length; }
  function duel(s) { var tw = teamsWithPlayers(s); return tw.length === 2 && tw.every(function (t) { return activeIn(s, t).length === 1; }); }
  function passOn(s) {
    var c = s.cur, tw = teamsWithPlayers(s); if (!tw.length) return s;
    if (duel(s) && !c.crew) { close(s, "shown"); return s; } // 1'e 1: pas yok, doğrusu açılır, sıra rakibe geçer
    var start = s.teamIds.indexOf(c.team);
    // pas sırası: çekenden sonraki takımlar, sonra çekenin takımı, dönerek
    for (var k = 0; k < s.teamIds.length * 2; k++) {
      c.passIdx += 1;
      var t = s.teamIds[(start + c.passIdx) % s.teamIds.length];
      if (tw.indexOf(t) < 0) continue;
      var p = nextFrom(s, t, "passPtr"); if (p && c.crew && p === c.tell) { p = nextFrom(s, t, "passPtr"); if (p === c.tell) p = null; } // anlatana pas gelmez
      if (!p) continue;
      c.ans = p; c.ansTeam = t; c.tries += 1; (c.tried = c.tried || []).push(p); count(s, p); return s;
    }
    return s;
  }
  A.ok = function (s, a) {            // öğretmen: Bildi (tek kart) / İkisini de bildi (DOUBLE)
    var c = s.cur; if (!c || c.type !== "q" || c.closed) return s;
    var first = c.ans === c.drawer && c.tries === 0;
    if (c.calm) { if (c.read) return s; note(s, c.ans, c.ids[0], 1); close(s, "ok"); return s; }
    if (!c.crew) c.ids.forEach(function (id) { note(s, c.ans, id, 1); });
    if (c.crew) { if (c.own) { award(s, c.tell, 1, 0); award(s, c.ans, 1, 2); } else award(s, c.ans, 1, 1); close(s, "ok"); return s; }
    if (!c.dbl) { if (first) { award(s, c.ans, 2, 2); } else { award(s, c.ans, 1, 1); } close(s, "ok"); return s; }
    if (first) { award(s, c.ans, 4, 4); close(s, "ok"); return s; }
    award(s, c.ans, c.firstOk ? 1 : 2, 3); close(s, "ok"); return s;
  };
  A.half = function (s) {             // DOUBLE: çeken ilkini bildi, ikinciyi bilemedi
    var c = s.cur; if (!c || !c.dbl || c.closed || c.ans !== c.drawer || c.tries !== 0) return s;
    note(s, c.ans, c.ids[0], 1); note(s, c.ans, c.ids[1], 0); award(s, c.ans, 2, 0); c.firstOk = true; return passOn(s);
  };
  A.no = function (s, a) {            // Bilemedi (öğretmen ya da sırası gelen öğrenci)
    var c = s.cur; if (!c || c.type !== "q" || c.closed) return s;
    if (a.by && a.by !== "teacher" && a.by !== c.ans) return s;
    if (c.calm) { if (c.read) return s; note(s, c.ans, c.ids[0], 0); c.read = true; c.shown = true; return s; }
    if (!c.dbl || (c.ans === c.drawer && c.tries === 0)) note(s, c.ans, c.ids[0], 0); // DOUBLE pasında hangi kartın bilinemediği belli değil
    if (c.dbl && c.ans === c.drawer && c.tries === 0) c.firstOk = false;
    return c.crew && c.own ? ownGuess(s) : passOn(s);
  };
  A.foul = function (s) {             // yasak kelime / çizerken konuştu: takım hakkını kaybeder
    var c = s.cur; if (!c || !c.crew || !c.own || c.closed) return s; c.own = false; return passOn(s);
  };
  A.show = function (s) { var c = s.cur; if (!c || c.type !== "q" || c.closed || c.calm) return s; close(s, "shown"); return s; };
  A.end = function (s) { s.ended = true; return s; };

  function behind(s) { // eşit sayıda kart çekmemiş takımlar
    var tw = teamsWithPlayers(s), d = s.drawn || {}, m = Math.max.apply(null, tw.map(function (t) { return d[t] || 0; }).concat([0]));
    return tw.filter(function (t) { return (d[t] || 0) < m; });
  }
  function reduce(state, action) {
    var f = A[action.type]; if (!f) return state;
    var s = clone(state); s = f(s, action) || s; if (s.cur && s.cur.write && s.cur.closed && !s.cur.wr) settle(s, action.wr); s.seq = (state.seq || 0) + 1; return s;
  }
  function tables(s) {
    var teams = s.teamIds.map(function (t) { return { id: t, score: s.teams[t].score }; }).sort(function (a, b) { return b.score - a.score; });
    var pl = Object.keys(s.players).map(function (k) { var p = s.players[k]; return { pid: k, name: p.name, team: p.team, score: p.score, cards: p.cards }; })
      .sort(function (a, b) { return b.score - a.score || a.cards - b.cards; });
    return { teams: teams, players: pl };
  }
  var api = { reduce: reduce, newGame: newGame, tables: tables, shuffleDeck: shuffleDeck, deckOk: deckOk, behind: behind, duel: duel, same: same, answers: all, isCrew: isCrew, ACTION_TEXT: ACTION_TEXT };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CBLogic = api;
})(this);
