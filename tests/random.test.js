/* Binlerce rastgele oyun: 2-4 takım, 2-15 kişi, eşitsiz gruplar, çıkan/dönen/geç gelen, iki deste */
global.window = {}; require("../decks/a2-superlative.js"); require("../decks/b1-guess.js");
var L = require("../js/logic.js"), assert = require("assert"), D = global.window.CB_DECKS, seen = {}, games = 0;
var R = function (n) { return Math.floor(Math.random() * n); };
for (var g = 0; g < 2500; g++) {
  var nt = 2 + g % 3, ids = ["A", "B", "C", "D"].slice(0, nt), np = Math.max(2, 1 + R(15)), dk = g % 2 ? "b1-guess" : "a2-superlative";
  var cards = D[dk].cards.slice().sort(function () { return Math.random() - .5; }).slice(0, 12 + R(64));
  var s = L.newGame({ cards: cards, teams: ids }), P = [];
  for (var i = 0; i < np; i++) { P.push("p" + i); s = L.reduce(s, { type: "join", pid: "p" + i, name: "N" + i, team: i < 2 ? ids[i] : ids[R(nt)], noPhone: !R(4) }); }
  s = L.reduce(s, { type: "start" }); var steps = 0, draws = 0;
  while (!s.ended) {
    assert(++steps < 4000, "sonsuz dongu");
    var b = s, c = s.cur;
    if (!R(40)) s = L.reduce(s, { type: "gone", pid: P[R(P.length)] });
    if (!R(120)) { var q = "p" + P.length; P.push(q); s = L.reduce(s, { type: "join", pid: q, name: q, team: ids[R(nt)] }); }
    if (!P.some(function (p) { return !s.players[p].gone; })) s = L.reduce(s, { type: "gone", pid: P[0] });
    if (!c || c.closed) {
      s = L.reduce(s, { type: "draw" }); var n = s.cur; if (!n) continue;
      if (n.type === "act") seen[n.a] = 1;
      else {
        n.ids.forEach(function (id) { seen[s.cards[id].t] = 1; }); if (n.dbl) { seen.DOUBLE = 1; n.ids.forEach(function (id) { assert(!L.isCrew(s.cards[id]), "DOUBLE icinde ekip karti"); }); }
        if (n.crew) { assert(n.own && n.ans !== n.tell && s.players[n.ans].team === n.team); } else assert.equal(n.ans, n.drawer);
      }
    } else {
      var who = s.players[c.ans], t0 = JSON.stringify(s.teams), sc = function (x, p) { return x.players[p].score; }, r = R(100), type = r < 45 ? "ok" : r < 92 ? "no" : r < 96 ? "show" : "foul"; if (c.dbl && !c.tries && r > 45 && r < 65) type = "half"; if (c.tries > 25) type = "show";
      var wr = {}; if (c.write) { seen.write = 1; assert(!c.dbl && !c.crew && !L.duel(s) || L.duel(s)); Object.keys(s.players).forEach(function (p) { if (R(3)) wr[p] = R(2) ? s.cards[c.ids[0]].ans.split(" / ")[0].toUpperCase() : "I do not know"; }); }
      var z = L.reduce(s, { type: type, by: "teacher", wr: wr }), dt = z.teams[c.ansTeam].score - s.teams[c.ansTeam].score;
      if (type === "ok" && !c.dbl && c.crew) { assert.equal(dt, c.own ? 2 : 1); if (c.own) assert.equal(sc(z, c.tell) - sc(s, c.tell), 1); assert.equal(sc(z, c.ans) - sc(s, c.ans), 1); seen[c.own ? "ekip bildi" : "rakip bildi"] = 1; }
      if (type === "ok" && !c.dbl && !c.crew) assert.equal(dt, c.tries ? 1 : 2);
      if (type === "no" && c.crew) { assert(z.cur.ans !== c.tell, "anlatana pas geldi"); if (z.cur.own) assert(c.guessed.indexOf(z.cur.ans) < 0, "ayni kisi iki tahmin"); }
      if (type === "no") assert.equal(JSON.stringify(z.teams), t0);
      if (type === "foul" && c.crew && c.own) { assert(!z.cur.own); seen.foul = 1; }
      if (type === "no") assert(s.players[z.cur.ans]);
      if ((type === "no" || type === "half") && L.duel(s) && !c.crew) { assert(z.cur.closed && z.cur.res === "shown", "1e1 pas oldu"); assert.notEqual(z.turn, s.teamIds.indexOf(c.team)); seen.duel = 1; }
      if (type === "no" && !L.duel(s)) assert(!z.cur.closed);
      if (c.write && z.cur.closed) { assert(z.cur.wr && !z.cur.wr[c.drawer] && !z.cur.wopen); Object.keys(z.cur.wr).forEach(function (p) { var w = z.cur.wr[p], d = (z.players[p].wn || 0) - (s.players[p].wn || 0); assert.equal(d, w.ok && !c.hard ? 1 : 0); if (c.hard) seen.hard = 1; assert.equal(w.ok, w.t !== "I do not know"); if (p !== c.ans) assert.equal(sc(z, p) - sc(s, p), w.ok && (c.hard || z.players[p].wn % 4 === 0) ? 1 : 0); if (!w.ok) { var q2 = L.reduce(z, { type: "accept", pid: p }); if (c.hard) assert.equal(sc(q2, p), sc(z, p) + 1); else assert.equal(q2.players[p].wn, (z.players[p].wn || 0) + 1); assert.equal(JSON.stringify(L.reduce(q2, { type: "accept", pid: p }).players), JSON.stringify(q2.players), "iki kez kabul"); } }); }
      s = z;
    }
    ids.forEach(function (t) { assert(s.teams[t].score >= 0, "eksi puan"); });
    if (!R(900)) s = L.reduce(s, { type: "end" });
  }
  var T = L.tables(s); assert.equal(T.players.length, P.length); games++;
}
["STEAL", "GIFT", "OOPS", "DOUBLE", "TABOO", "DRAW", "ekip bildi", "rakip bildi", "foul", "duel", "write", "hard"].forEach(function (k) { assert(seen[k], k + " hic cikmadi"); });
console.log("RASTGELE OYUN OK", games);

[["He cant be hungry", "He can't be hungry."], ["its a cat", "It is a cat.", 0], ["He can’t be hungry!", "He can't be hungry."], ["ıt might raın later", "It might rain later. / It may rain later."], ["it may rain later", "It might rain later. / It may rain later."], ["You need not shout", "You needn't shout. / You don't need to shout."], ["He mustn't be hungry", "He can't be hungry.", 0], ["", "He can't be hungry.", 0], ["My brothers car is bigger", "My brother's car is bigger.", 0]].forEach(function (x) { assert.equal(L.same(x[0], x[1]), x[2] !== 0, x[0]); });
console.log("YAZMA ESLESME OK");

[2, 3, 4].forEach(function (nt) { // yazma kartları takımlara eşit düşmeli
  var ids = ["A", "B", "C", "D"].slice(0, nt), s = L.newGame({ cards: D["a2-superlative"].cards.filter(function (c) { return c.t !== "ACTION"; }), teams: ids }), w = {}, all = 0, wr = 0;
  for (var i = 0; i < nt * 3; i++) s = L.reduce(s, { type: "join", pid: "p" + i, name: "N" + i, team: ids[i % nt] }); s = L.reduce(s, { type: "start" });
  while (!s.ended) { s = L.reduce(s, { type: "draw" }); if (s.ended) break; all++; if (s.cur.write) { wr++; w[s.cur.team] = (w[s.cur.team] || 0) + 1; } s = L.reduce(s, { type: "ok" }); }
  var v = ids.map(function (t) { return w[t] || 0; }); assert(Math.max.apply(null, v) - Math.min.apply(null, v) <= 1, v.join()); assert(Math.abs(wr * 2 - all) <= nt); console.log("yazma karti dagilimi", v.join("/"), "toplam", wr + "/" + all);
});
