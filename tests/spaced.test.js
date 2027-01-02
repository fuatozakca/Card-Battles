/* aralıklı tekrar */
global.window = {}; require("../decks/a2-superlative.js"); require("../decks/b1-guess.js");
var G = require("../js/league.js"), L = require("../js/logic.js"), A = require("assert"), D = 864e5, t0 = new Date(2027, 0, 2, 11, 0).getTime(), g = function (d, miss, hit) { return { at: t0 + d * D, miss: miss, hit: hit }; }, X = "x.", Y = "y.";
var at = function (d, h) { return t0 + d * D + (h || 0) * 36e5; };
var a = { a: g(0, [[X, 1], [Y, 3]]) };
A.deepEqual(G.due(a, at(1)), [], "ertesi gun donmez"); A.deepEqual(G.due(a, at(7)), [Y, X], "haftaya doner, cok takilinan once");
A.deepEqual(G.due({ a: g(1, [[X, 1]]) }, at(7, -2)), [X], "pazar takilan cumartesi doner");
a.b = g(1, undefined, [X]); A.deepEqual(G.due(a, at(7)), [Y, X], "gunu gelmeden bilmek saymaz");
a.c = g(7, [[Y, 1]], [X]); A.deepEqual(G.due(a, at(8)), []); A.deepEqual(G.due(a, at(14)), [Y], "yine takilan haftaya"); A.deepEqual(G.due(a, at(21)).sort(), [X, Y], "bilinen 14 gun sonra bir kez daha");
a.d = g(21, undefined, [X, Y]); A.deepEqual(G.due(a, at(28)), []); A.deepEqual(G.due(a, at(35)), [Y], "X bitti");
A.deepEqual(G.due({ old: { at: t0, players: [] } }, at(30)), [], "eski kayit"); A.deepEqual(G.due({}, 1), []);
var K = window.CB_DECKS, a2 = K["a2-superlative"].cards, b1 = K["b1-guess"].cards, q = function (l) { return l.filter(function (c) { return c.t !== "ACTION"; }).length; }, back = a2.filter(function (c) { return c.t === "SITUATION"; }).slice(0, 15);
for (var i = 0; i < 500; i++) [b1.slice(0, 20 + i % 45), a2.slice().sort(function () { return Math.random() - .5; }).slice(0, 50)].forEach(function (p) {
  var m = G.mix(p, back); A.equal(m.cards.length, p.length); A.equal(q(m.cards), q(p)); A(m.rep.length <= q(p) / 5); var s = {}; m.cards.forEach(function (c) { if (c.t === "ACTION") return; A(!s[c.t + c.s + c.ans], "ayni kart iki kez"); s[c.t + c.s + c.ans] = 1; }); m.rep.forEach(function (x) { A(m.cards.some(function (c) { return c.ans === x; })); });
});
var s = L.newGame({ cards: a2, teams: ["A", "B"] }); s.log = [["p", 0, 0], ["r", 0, 1], ["p", 1, 1]]; A.deepEqual(G.cards(s), { miss: [[a2[0].ans, 1]], hit: [a2[1].ans] });
console.log("ARALIKLI TEKRAR OK");
