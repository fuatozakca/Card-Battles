const L = require("../js/league.js"), a = require("assert");
const d = (y, m, g) => new Date(y, m - 1, g, 15).getTime();
const G = {
  X1: { at: d(2027,1,2), players: [{pid:"a",name:"Ali",score:8,cards:6},{pid:"b",name:"Ece",score:8,cards:4},{pid:"c",name:"Can",score:5,cards:5}] },
  X2: { at: d(2027,1,3), players: [{pid:"c",name:"Can",score:6,cards:4}] },
  X3: { at: d(2027,1,9), players: [{pid:"a",name:"Ali",score:2,cards:2},{pid:"b",name:"Ece",score:2,cards:4}] } };
let t = L.table(G, { a: { name: "Ali K." } });
a.deepStrictEqual(t.map(r => [r.rank, r.name, r.score, r.cards, r.games]), [[1,"Can",11,9,2],[2,"Ali K.",10,8,2],[2,"Ece",10,8,2]]); // tam eşitlikte sıra paylaşılır
t = L.table(G, null, L.weekStart(d(2027,1,2)));
a.deepStrictEqual(t.map(r => r.name), ["Can","Ece","Ali"]); // cumartesi+pazar aynı hafta; az kartta alan üstte
a.strictEqual(L.weeks(G).length, 2);
a.strictEqual(new Date(L.weekStart(d(2027,1,3))).getDay(), 1);
a.strictEqual(L.findName({ x: { name: "Işıl Çakır" } }, "  ışıl  çakır "), "x");
a.strictEqual(L.findName({ x: { name: "İrem" } }, "irem"), "x");
console.log("LEAGUE OK");

(function () { // eşitlik bozma
  var G = require("../js/league.js"), A = require("assert"), P = function (id, t, s, c) { return { pid: id, name: id, team: t, score: s, cards: c }; }, g = function (at, a, b, ps) { return { at: at, teams: [{ id: "A", score: a }, { id: "B", score: b }], players: ps }; }, now = Date.now();
  var t = G.table({ x: g(now, 9, 4, [P("z", "A", 5, 6), P("a", "B", 5, 6)]) }); A.equal(t[0].pid, "z", "galibiyet"); A.equal(t[1].rank, 2);
  t = G.table({ x: g(now, 9, 4, [P("z", "A", 5, 6), P("a", "A", 3, 4), P("k", "A", 3, 9)]), y: g(now, 9, 4, [P("z", "A", 2, 4), P("a", "A", 4, 6), P("k", "A", 5, 6)]), w: g(now, 5, 5, [P("z", "A", 3, 3), P("a", "A", 3, 3)]) });
  var z = t.filter(function (r) { return r.pid === "z"; })[0], a = t.filter(function (r) { return r.pid === "a"; })[0]; A.equal(z.score, a.score); A.equal(z.cards, a.cards); A.equal(z.wins, a.wins); A(z.best > a.best); A(z.rank < a.rank, "takimin en iyisi");
  t = G.table({ x: g(now, 5, 5, [P("z", "A", 5, 6), P("a", "B", 5, 6)]) }); A.equal(t[0].rank, 1); A.equal(t[1].rank, 1, "tam esitlik paylasilir"); A.equal(t[0].wins, 0);
  console.log("ESITLIK OK");
})();

(function () { // adil lig puanı: 800 oyunda küçük ve büyük takımın kişi başı ortalaması eşitlenmeli
  global.window = global.window || {}; require("../decks/a2-superlative.js"); var L = require("../js/logic.js"), G = require("../js/league.js"), A = require("assert"), D = global.window.CB_DECKS["a2-superlative"].cards;
  [[6, 5], [7, 4], [8, 3], [4, 4, 3]].forEach(function (T) {
    var raw = T.map(function () { return [0, 0]; }), lig = T.map(function () { return [0, 0]; }), ids = ["A", "B", "C"].slice(0, T.length);
    for (var g = 0; g < 200; g++) {
      var s = L.newGame({ cards: D.slice().sort(function () { return Math.random() - .5; }).slice(0, 40), teams: ids }), n = 0;
      T.forEach(function (k, t) { for (var i = 0; i < k; i++) s = L.reduce(s, { type: "join", pid: "p" + n, name: "N" + n++, team: ids[t] }); }); s = L.reduce(s, { type: "start" });
      while (!s.ended) { var c = s.cur; s = L.reduce(s, c && c.hear && c.wopen ? { type: "lock", wr: c.hear.ls.reduce(function (o, p) { if (Math.random() < .7) o[p] = c.hear.t; return o; }, {}) } : !c || c.closed ? { type: "draw" } : Math.random() < .6 ? { type: "ok" } : { type: "no", by: "teacher" }); }
      var f = G.fair(s); Object.keys(f).forEach(function (k) { var p = s.players[k], i = ids.indexOf(p.team); raw[i][0] += p.score; raw[i][1]++; lig[i][0] += f[k]; lig[i][1]++; });
    }
    var m = function (a) { return a.map(function (x) { return +(x[0] / x[1]).toFixed(1); }); }, L2 = m(lig); console.log(T.join("-"), "once", m(raw).join("/"), "sonra", L2.join("/")); A(Math.max.apply(null, L2) - Math.min.apply(null, L2) < 0.5);
  });
  console.log("ADIL LIG OK");
})();
