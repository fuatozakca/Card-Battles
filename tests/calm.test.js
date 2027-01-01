/* Tekrar modu ve konu listesi: 1-15 kişi, rastgele */
global.window = {}; require("../decks/a2-superlative.js"); require("../decks/b1-guess.js");
var L = require("../js/logic.js"), G = require("../js/league.js"), T = require("../js/topics.js").topic, assert = require("assert"), D = global.window.CB_DECKS, R = function (n) { return Math.floor(Math.random() * n); };
Object.keys(D).forEach(function (k) { D[k].cards.forEach(function (c) { assert(T(c) !== "Diğer", "konusuz kart: " + c.ans); }); });
for (var g = 0; g < 3000; g++) {
  var cards = D[g % 2 ? "b1-guess" : "a2-superlative"].cards.filter(function (c) { return c.t !== "ACTION" && !L.isCrew(c); }).slice(0, 8 + R(50)), s = L.newGame({ cards: cards, teams: ["A"], calm: true }), np = 1 + R(15), P = [], step = 0, asked = {}, good = 0, bad = 0, pend = {};
  for (var i = 0; i < np; i++) { P.push("p" + i); s = L.reduce(s, { type: "join", pid: "p" + i, name: "N" + i, team: "A" }); }
  s = L.reduce(s, { type: "start" }); var leave = !R(4);
  while (!s.ended) {
    assert(++step < 3000, "sonsuz"); var c = s.cur;
    if (leave && np > 1 && step === 9) s = L.reduce(s, { type: "gone", pid: "p0" });
    if (!c || c.closed) { s = L.reduce(s, { type: "draw" }); if (s.cur) { asked[s.cur.ids[0]] = 1; if (s.cur.again) { assert(pend[s.cur.ans + ":" + s.cur.ids[0]], "baskasinin karti geldi"); } } continue; }
    if (c.read) { var z = L.reduce(s, { type: "got", yes: 1, by: "baska" }); assert(!z.cur.closed, "baskasi basabildi"); pend[c.ans + ":" + c.ids[0]] = 1; s = L.reduce(s, { type: "got", yes: R(2), by: c.ans }); assert(s.cur.closed); continue; }
    if (R(100) < 60) { s = L.reduce(s, { type: "ok" }); good++; } else { s = L.reduce(s, { type: "no", by: R(2) ? "teacher" : c.ans }); assert(s.cur.read && !s.cur.closed); bad++; }
  }
  assert.equal(Object.keys(asked).length, cards.length, "sorulmayan kart"); assert.equal(s.teams.A.score, 0);
  if (!leave) assert.equal(Object.keys(s.back).length, 0, "geri gelmeyen kart");
  var n = G.needs(s, T), ok = 0, all = 0; n.forEach(function (r) { ok += r.ok; all += r.n; }); assert.equal(ok, good); assert.equal(all, good + bad);
}
var rg = { at: Date.now(), calm: true, players: [{ pid: "x", name: "X", score: 0, cards: 3, tops: [{ k: "should", ok: 1, n: 3 }] }] }; assert.equal(G.table({ a: rg }).length, 0); assert.equal(G.termNeeds({ a: rg }, "x")[0].k, "should"); assert.equal(G.termNeeds({ a: rg }, "y").length, 0);
console.log("TEKRAR MODU OK");
