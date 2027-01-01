/* Kartın konusu: doğru cevaba bakarak bulunur. Tekrar listesi bunu kullanır. */
(function (root) {
  "use strict";
  var T = [
    [/\b(hopes|promise|agreed) to\b/i, "fiil + to"], [/able to/i, "be able to"], [/\b(must|can't|cannot) (be|love)\b/i, "must be / can't be"], [/\b(might|may)\b/i, "might / may / could"], [/needn't|don't need to/i, "needn't / don't need to"],
    [/^(let's|shall i|why don't we|how about)/i, "Öneri (let's, shall I, how about)"], [/mustn't/i, "mustn't"], [/don't have to|doesn't have to/i, "don't have to"], [/\bhad to\b/i, "had to"], [/\b(have|has) to\b/i, "have to"],
    [/\bshould\b/i, "should"], [/\b(too hot|enough)\b/i, "too / enough"], [/\bthan\b|should .*earlier/i, "Karşılaştırma (-er than)"],
    [/\bthe (most|best|worst|furthest|\w+est)\b/i, "En … (superlative)"], [/\bI'll\b/i, "will (teklif)"], [/haven't|hasn't/i, "Present perfect"], [/\bwas \w+ing\b/i, "Past continuous"],
    [/\b(that|which) (has|have)\b/i, "which / that"], [/usually|\b(is|are) \w+ing\b/i, "Present simple / continuous"], [/\bmine\b|'s\b|s' /i, "Sahiplik (mine, 's)"], [/^I (want|love)\b/, "want / love (-ing almaz)"], [/whose/i, "Sahiplik (mine, 's)"]
  ];
  function topic(c) { if (!c || c.t === "ACTION" || c.t === "TABOO" || c.t === "DRAW") return ""; for (var i = 0; i < T.length; i++) if (T[i][0].test(c.ans)) return T[i][1]; return "Diğer"; }
  if (typeof module !== "undefined" && module.exports) module.exports = { topic: topic }; else root.CBTopic = topic;
})(this);
