/* Dönem ligi: saf hesap. Toplam puan; eşitse daha az kartta alan üstte; o da eşitse sıra paylaşılır. */
(function (root) {
  "use strict";
  function rank(rows) { // rows: {name, score, cards}
    rows = rows.slice().sort(function (a, b) { return b.score - a.score || a.cards - b.cards || String(a.name).localeCompare(String(b.name), "tr"); });
    rows.forEach(function (r, i) { var p = rows[i - 1]; r.rank = p && p.score === r.score && p.cards === r.cards ? p.rank : i + 1; });
    return rows;
  }
  function weekStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); } // pazartesi
  function list(games) { return Object.keys(games || {}).map(function (k) { var g = games[k]; g.id = k; return g; }).sort(function (a, b) { return b.at - a.at; }); }
  function table(games, roster, week) {
    var by = {};
    list(games).forEach(function (g) {
      if (week != null && weekStart(g.at) !== week) return;
      (g.players || []).forEach(function (p) {
        var r = by[p.pid] = by[p.pid] || { pid: p.pid, name: roster && roster[p.pid] ? roster[p.pid].name : p.name, score: 0, cards: 0, games: 0 };
        r.score += p.score; r.cards += p.cards; r.games += 1;
      });
    });
    return rank(Object.keys(by).map(function (k) { return by[k]; }));
  }
  function weeks(games) { var s = {}; list(games).forEach(function (g) { s[weekStart(g.at)] = 1; }); return Object.keys(s).map(Number).sort(function (a, b) { return b - a; }); }
  function result(s) { // biten oyundan lig kaydı; hiç kart görmeyen (çıkmış) yazılmaz
    return { at: s.at, deck: s.deck, teams: s.teamIds.map(function (t) { return { id: t, score: s.teams[t].score }; }),
      players: Object.keys(s.players).filter(function (k) { return s.players[k].cards > 0; }).map(function (k) { var p = s.players[k]; return { pid: k, name: p.name, team: p.team, score: p.score, cards: p.cards }; }) };
  }
  function norm(n) { return String(n || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr"); }
  function findName(roster, name) { var n = norm(name); return Object.keys(roster || {}).filter(function (k) { return norm(roster[k].name) === n; })[0] || null; }
  var api = { rank: rank, table: table, weeks: weeks, weekStart: weekStart, list: list, result: result, findName: findName, norm: norm };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CBLeague = api;
})(this);
