/* her kart ne istediğini söylemeli; cevap ve görev eksik kalmasın */
global.window = {}; var fs = require("fs"), A = require("assert");
fs.readdirSync(__dirname + "/../decks").forEach(function (f) { require("../decks/" + f); });
Object.keys(window.CB_DECKS).forEach(function (k) { window.CB_DECKS[k].cards.forEach(function (c) {
  if (c.t === "ACTION") return; A(c.s && c.ans, k + " eksik kart");
  if (!/TABOO|DRAW|TRANSLATE/.test(c.t)) A(c.r, "gorev satiri yok: " + c.s);
  A(!/atat[uü]rk|yoga|meditat|selin/i.test(JSON.stringify(c)), "yasakli icerik: " + c.s);
  if (!/TABOO|DRAW/.test(c.t) && /\byours?\b|\byou\b/i.test(c.s.replace(/"[^"]*"/g, ""))) A(/söyle|teklif|tavsiye/.test(c.r), "kart ben diliyle yazılmalı: " + c.s); // konuşan hep kartı okuyan
  if (!/TABOO|DRAW|TRANSLATE|CHANGE/.test(c.t)) { // ipucu kelimeleri cevabın kendisi olmasın: öğrencinin katacağı en az bir şey kalmalı
    var w = function (t) { return t.toLowerCase().replace(/[^a-z' ]+/g, " ").trim().split(/\s+/); }, h = w(c.h || "");
    A(w(c.ans.split(" / ")[0]).some(function (x) { return h.indexOf(x) < 0 && !/^(a|an|the)$/.test(x); }), "ipucu cevabi veriyor: " + c.ans);
  }
  (c.alt || []).forEach(function (a) { A(c.ans.split(" / ").indexOf(a) < 0, "ayni cevap iki kez: " + a); });
}); });
console.log("DESTE OK");
