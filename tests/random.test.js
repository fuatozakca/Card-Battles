/* Binlerce rastgele oyun: 2-4 takım, 2-15 kişi, eşitsiz gruplar, çıkan/dönen/geç gelen, iki deste */
global.window = {}; require("../decks/a2-superlative.js"); require("../decks/b1-guess.js");
var L = require("../js/logic.js"), assert = require("assert"), D = global.window.CB_DECKS, seen = {}, games = 0;
var R = function (n) { return Math.floor(Math.random() * n); };
for (var g = 0; g < 2500; g++) {
  var nt = 2 + g % 3, ids = ["A", "B", "C", "D"].slice(0, nt), np = Math.max(2, 1 + R(15)), dk = g % 2 ? "b1-guess" : "a2-superlative";
  var cards = D[dk].cards.slice().sort(function () { return Math.random() - .5; }).slice(0, 12 + R(64));
  var s = L.newGame({ cards: cards, teams: ids }), P = [];
  for (var i = 0; i < np; i++) { P.push("p" + i); s = L.reduce(s, { type: "join", pid: "p" + i, name: "N" + i, team: i < 2 ? ids[i] : ids[R(nt)], noPhone: !R(4), host: g % 3 === 0 && i && R(2) ? "p0" : null }); if (s.players["p" + i].host) s.players["p" + i].noPhone = true; }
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
      var z = L.reduce(s, { type: type, by: "teacher", other: !R(8) }), dt = z.teams[c.ansTeam].score - s.teams[c.ansTeam].score;
      if (type === "ok" && !c.dbl && c.crew) { assert.equal(dt, c.own ? 2 : 1); if (c.own) assert.equal(sc(z, c.tell) - sc(s, c.tell), 1); assert.equal(sc(z, c.ans) - sc(s, c.ans), 1); seen[c.own ? "ekip bildi" : "rakip bildi"] = 1; }
      if (type === "ok" && !c.dbl && !c.crew) assert.equal(dt, c.tries ? 1 : 2);
      if (type === "no" && c.crew) { assert(z.cur.ans !== c.tell, "anlatana pas geldi"); if (z.cur.own) assert(c.guessed.indexOf(z.cur.ans) < 0, "ayni kisi iki tahmin"); }
      if (type === "no") assert.equal(JSON.stringify(z.teams), t0);
      if (type === "foul" && c.crew && c.own) { assert(!z.cur.own); seen.foul = 1; }
      if (type === "no") assert(s.players[z.cur.ans]);
      if ((type === "no" || type === "half") && L.duel(s) && !c.crew) { assert(z.cur.closed && z.cur.res === "shown", "1e1 pas oldu"); assert.notEqual(z.turn, s.teamIds.indexOf(c.team)); seen.duel = 1; }
      if (type === "no" && !L.duel(s)) assert(!z.cur.closed);
      if (z.cur.hear) { // duyduğunu kur
        assert(type === "ok" && !c.dbl && !c.crew && z.cur.wopen && !z.cur.shown); assert.equal(L.reduce(z, { type: "draw" }).pos, z.pos, "tur acikken kart cekildi");
        var h = z.cur.hear, wr = {}; h.ls.forEach(function (p) { assert(!z.players[p].noPhone && !z.players[p].gone); if (p === c.ans) assert(L.shared(z, p)); var r = R(3); if (r) wr[p] = r === 1 ? h.t.toUpperCase() : "I do not know"; });
        var y = L.reduce(z, { type: "lock", wr: wr }); assert(y.cur.shown && !y.cur.wopen); assert.equal(JSON.stringify(y.teams), JSON.stringify(z.teams), "takim puani degisti");
        Object.keys(y.players).forEach(function (p) { var d = sc(y, p) - sc(z, p), a = y.players[p], in_ = h.ls.indexOf(p) >= 0, hit = wr[p] && wr[p] !== "I do not know"; assert(a.score >= 0);
          if (!in_ || hit || L.shared(z, p)) { assert.equal(d, 0); assert.equal(a.wm, z.players[p].wm); } else { assert.equal(a.wm, (z.players[p].wm || 0) + 1); assert.equal(d, a.wm % 4 === 0 && sc(z, p) > 0 ? -1 : 0); if (d) seen.kesinti = 1; } });
        assert.equal(JSON.stringify(y.log), JSON.stringify(z.log)); seen.hear = 1; if (h.ls.some(function (p) { return L.shared(z, p); })) seen.ortak = 1; z = y;
      }
      s = z;
    }
    ids.forEach(function (t) { assert(s.teams[t].score >= 0, "eksi puan"); });
    if (!R(900)) s = L.reduce(s, { type: "end" });
  }
  var T = L.tables(s); assert.equal(T.players.length, P.length); games++;
}
["STEAL", "GIFT", "OOPS", "DOUBLE", "TABOO", "DRAW", "ekip bildi", "rakip bildi", "foul", "duel", "hear", "ortak", "kesinti"].forEach(function (k) { assert(seen[k], k + " hic cikmadi"); });
console.log("RASTGELE OYUN OK", games);

[["He cant be hungry", "He can't be hungry."], ["its a cat", "It is a cat.", 0], ["He can’t be hungry!", "He can't be hungry."], ["ıt might raın later", "It might rain later. / It may rain later."], ["it may rain later", "It might rain later. / It may rain later."], ["You need not shout", "You needn't shout. / You don't need to shout."], ["He mustn't be hungry", "He can't be hungry.", 0], ["", "He can't be hungry.", 0], ["My brothers car is bigger", "My brother's car is bigger.", 0]].forEach(function (x) { assert.equal(L.same(x[0], x[1]), x[2] !== 0, x[0]); });
console.log("YAZMA ESLESME OK");

Object.keys(D).forEach(function (k) { D[k].cards.forEach(function (c, i) { if (c.t === "ACTION" || L.isCrew(c)) return; c.ans.split(" / ").concat(c.alt || []).forEach(function (t) { var a = L.chips(t, c.h, i), w = t.replace(/[.,?!]/g, "").split(/\s+/); assert.equal(a.length, w.length + 2, t); assert(L.same1(w.join(" "), t)); var b = a.map(function (x) { return x.toLowerCase(); }); w.forEach(function (x) { var q = b.indexOf(x.toLowerCase()); assert(q >= 0, t); b.splice(q, 1); }); b.forEach(function (x) { assert(w.map(function (y) { return y.toLowerCase(); }).indexOf(x) < 0, "yaniltici cumlede var: " + t); }); }); }); });
console.log("KELIMELER OK");
