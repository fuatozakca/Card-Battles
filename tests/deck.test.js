/* her kart ne istediğini söylemeli; cevap ve görev eksik kalmasın */
global.window = {}; var fs = require("fs"), A = require("assert");
fs.readdirSync(__dirname + "/../decks").forEach(function (f) { require("../decks/" + f); });
Object.keys(window.CB_DECKS).forEach(function (k) { window.CB_DECKS[k].cards.forEach(function (c) {
  if (c.t === "ACTION") return; A(c.s && c.ans, k + " eksik kart");
  if (!/TABOO|DRAW|TRANSLATE/.test(c.t)) A(c.r, "gorev satiri yok: " + c.s);
  A(!/atat[uü]rk|yoga|meditat|selin/i.test(JSON.stringify(c)), "yasakli icerik: " + c.s);
  (c.alt || []).forEach(function (a) { A(c.ans.split(" / ").indexOf(a) < 0, "ayni cevap iki kez: " + a); });
}); });
console.log("DESTE OK");
