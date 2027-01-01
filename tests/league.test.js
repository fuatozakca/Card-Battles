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
