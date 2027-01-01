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
      v: 1, deck: opts.deckName || "", cards: opts.cards, order: [], pos: 0,
      teamIds: ids, teams: teams, players: {}, queue: q,
      drawPtr: zero(ids), passPtr: zero(ids), turn: 0,
      started: false, ended: false, cur: null, redraw: null, seq: 0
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
      if (!wantQuestion || !isAct(c)) { var id = s.order.splice(i, 1)[0]; s.order.splice(s.pos, 0, id); s.pos++; return id; }
    }
    return null;
  }
  A.draw = function (s) {
    if (!s.started || s.ended) return s;
    if (s.cur && !s.cur.closed && s.cur.type !== "act") return s;
    var team, drawer;
    if (s.redraw) { team = s.redraw.team; drawer = s.redraw.pid; s.redraw = null; }
    else {
      var tw = teamsWithPlayers(s); if (!tw.length) return s;
      for (var k = 0; k < s.teamIds.length; k++) { team = s.teamIds[(s.turn + k) % s.teamIds.length]; if (tw.indexOf(team) >= 0) { s.turn = (s.turn + k) % s.teamIds.length; break; } }
      drawer = nextFrom(s, team, "drawPtr");
    }
    var id = nextCard(s, false);
    if (id === null) { s.ended = true; s.cur = null; return s; }
    var c = s.cards[id];
    if (isAct(c) && c.a !== "DOUBLE") {
      var opp = otherTeams(s, team);
      if (c.a === "GIFT") s.teams[team].score += 1;
      if (c.a === "STEAL" && opp.length) { var v = pickRichest(s, opp); if (s.teams[v].score > 0) { s.teams[v].score -= 1; s.teams[team].score += 1; } }
      if (c.a === "OOPS" && opp.length) { if (s.teams[team].score > 0) { s.teams[team].score -= 1; s.teams[pickPoorest(s, opp)].score += 1; } }
      s.cur = { type: "act", a: c.a, text: ACTION_TEXT[c.a], team: team, drawer: drawer, closed: true };
      s.redraw = { team: team, pid: drawer };
      return s;
    }
    if (isAct(c) && c.a === "DOUBLE") {
      var i1 = nextCard(s, true), i2 = nextCard(s, true);
      if (i1 === null || i2 === null) { s.cur = { type: "act", a: "DOUBLE", text: "Destede yeterli kart yok, normal devam.", team: team, drawer: drawer, closed: true }; s.redraw = { team: team, pid: drawer }; return s; }
      s.cur = { type: "q", ids: [i1, i2], dbl: true, firstOk: null, drawer: drawer, team: team, ans: drawer, ansTeam: team, tries: 0, passIdx: 0, closed: false, shown: false, res: "" };
      count(s, drawer); return s;
    }
    s.cur = { type: "q", ids: [id], dbl: false, drawer: drawer, team: team, ans: drawer, ansTeam: team, tries: 0, passIdx: 0, closed: false, shown: false, res: "" };
    count(s, drawer);
    return s;
  };
  function count(s, pid) { if (s.players[pid]) s.players[pid].cards += 1; }
  function otherTeams(s, team) { return teamsWithPlayers(s).filter(function (t) { return t !== team; }); }
  function pickRichest(s, ts) { return ts.slice().sort(function (a, b) { return s.teams[b].score - s.teams[a].score; })[0]; }
  function pickPoorest(s, ts) { return ts.slice().sort(function (a, b) { return s.teams[a].score - s.teams[b].score; })[0]; }
  function award(s, pid, ind, team) { if (s.players[pid]) s.players[pid].score += ind; s.teams[s.players[pid] ? s.players[pid].team : team].score += team === 0 ? 0 : team; }
  function close(s, res) { s.cur.closed = true; s.cur.shown = true; s.cur.res = res; s.turn = (s.teamIds.indexOf(s.cur.team) + 1) % s.teamIds.length; }
  // Pas sırası: bu kartı henüz denemeyen ilk kişi; takımda herkes denediyse sıradaki kişi yeniden dener
  function nextUntried(s, team, c) {
    var tried = (c.tried || []).concat([c.drawer]);
    var act = activeIn(s, team), fresh = act.filter(function (p) { return tried.indexOf(p) < 0; });
    if (!fresh.length) return nextFrom(s, team, "passPtr");
    for (var k = 0; k < act.length + 1; k++) { var p = nextFrom(s, team, "passPtr"); if (p && fresh.indexOf(p) >= 0) return p; }
    return fresh[0];
  }
  function passOn(s) {
    var c = s.cur, tw = teamsWithPlayers(s); if (!tw.length) return s;
    var start = s.teamIds.indexOf(c.team);
    // pas sırası: çekenden sonraki takımlar, sonra çekenin takımı, dönerek
    for (var k = 0; k < s.teamIds.length * 2; k++) {
      c.passIdx += 1;
      var t = s.teamIds[(start + c.passIdx) % s.teamIds.length];
      if (tw.indexOf(t) < 0) continue;
      var p = nextFrom(s, t, "passPtr"); if (!p) continue;
      c.ans = p; c.ansTeam = t; c.tries += 1; (c.tried = c.tried || []).push(p); count(s, p); return s;
    }
    return s;
  }
  A.ok = function (s, a) {            // öğretmen: Bildi (tek kart) / İkisini de bildi (DOUBLE)
    var c = s.cur; if (!c || c.type !== "q" || c.closed) return s;
    var first = c.ans === c.drawer && c.tries === 0;
    if (!c.dbl) { if (first) { award(s, c.ans, 2, 2); } else { award(s, c.ans, 1, 1); } close(s, "ok"); return s; }
    if (first) { award(s, c.ans, 4, 4); close(s, "ok"); return s; }
    award(s, c.ans, c.firstOk ? 1 : 2, 3); close(s, "ok"); return s;
  };
  A.half = function (s) {             // DOUBLE: çeken ilkini bildi, ikinciyi bilemedi
    var c = s.cur; if (!c || !c.dbl || c.closed || c.ans !== c.drawer || c.tries !== 0) return s;
    award(s, c.ans, 2, 0); c.firstOk = true; return passOn(s);
  };
  A.no = function (s, a) {            // Bilemedi (öğretmen ya da sırası gelen öğrenci)
    var c = s.cur; if (!c || c.type !== "q" || c.closed) return s;
    if (a.by && a.by !== "teacher" && a.by !== c.ans) return s;
    if (c.dbl && c.ans === c.drawer && c.tries === 0) c.firstOk = false;
    return passOn(s);
  };
  A.show = function (s) { var c = s.cur; if (!c || c.type !== "q" || c.closed) return s; close(s, "shown"); return s; };
  A.end = function (s) { s.ended = true; return s; };

  function reduce(state, action) {
    var f = A[action.type]; if (!f) return state;
    var s = clone(state); s = f(s, action) || s; s.seq = (state.seq || 0) + 1; return s;
  }
  function tables(s) {
    var teams = s.teamIds.map(function (t) { return { id: t, score: s.teams[t].score }; }).sort(function (a, b) { return b.score - a.score; });
    var pl = Object.keys(s.players).map(function (k) { var p = s.players[k]; return { pid: k, name: p.name, team: p.team, score: p.score, cards: p.cards }; })
      .sort(function (a, b) { return b.score - a.score || a.cards - b.cards; });
    return { teams: teams, players: pl };
  }
  var api = { reduce: reduce, newGame: newGame, tables: tables, shuffleDeck: shuffleDeck, deckOk: deckOk, ACTION_TEXT: ACTION_TEXT };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CBLogic = api;
})(this);
