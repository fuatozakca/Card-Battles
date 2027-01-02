/* Dönem ligi: saf hesap. Toplam puan; eşitse sırasıyla: daha az kart, takım galibiyeti, takımının en iyisi olma sayısı; hepsi eşitse sıra paylaşılır. */
(function (root) {
  "use strict";
  function order(a, b) { return b.score - a.score || a.cards - b.cards || (b.wins || 0) - (a.wins || 0) || (b.best || 0) - (a.best || 0); }
  function winner(teams) { var t = (teams || []).slice().sort(function (a, b) { return b.score - a.score; }); return t.length > 1 && t[0].score > t[1].score ? t[0].id : null; } // berabere bitende kazanan yok
  function isBest(p, ps) { return p.score > 0 && !ps.some(function (x) { return x.team === p.team && (x.score > p.score || (x.score === p.score && x.cards < p.cards)); }); }
  function rank(rows) { // rows: {name, score, cards, wins, best}
    rows = rows.slice().sort(function (a, b) { return order(a, b) || String(a.name).localeCompare(String(b.name), "tr"); });
    rows.forEach(function (r, i) { var p = rows[i - 1]; r.rank = p && order(p, r) === 0 ? p.rank : i + 1; });
    return rows;
  }
  function weekStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); } // pazartesi
  function list(games) { return Object.keys(games || {}).map(function (k) { var g = games[k]; g.id = k; return g; }).sort(function (a, b) { return b.at - a.at; }); }
  function table(games, roster, week) {
    var by = {};
    list(games).forEach(function (g) {
      if (g.calm || (week != null && weekStart(g.at) !== week)) return; // tekrar modu lige yazılmaz
      var won = winner(g.teams);
      (g.players || []).forEach(function (p) {
        var r = by[p.pid] = by[p.pid] || { pid: p.pid, name: roster && roster[p.pid] ? roster[p.pid].name : p.name, score: 0, cards: 0, games: 0, wins: 0, best: 0 };
        r.score = Math.round((r.score + (p.lp == null ? p.score : p.lp)) * 10) / 10; r.cards += p.cards; r.games += 1; if (won && p.team === won) r.wins += 1; if (isBest(p, g.players)) r.best += 1;
      });
    });
    return rank(Object.keys(by).map(function (k) { return by[k]; }));
  }
  function weeks(games) { var s = {}; list(games).forEach(function (g) { s[weekStart(g.at)] = 1; }); return Object.keys(s).map(Number).sort(function (a, b) { return b - a; }); }
  /* konu dökümü: {konu, ok, n} listesi; pid verilirse tek kişi. Kaydı azalan hata sırasıyla döner. */
  function needs(s, topic, pid) {
    var by = {};
    (s.log || []).forEach(function (l) { if (pid && l[0] !== pid) return; var k = topic(s.cards[l[1]]); if (!k) return; var r = by[k] = by[k] || { k: k, ok: 0, n: 0 }; r.n++; r.ok += l[2]; });
    return sortNeeds(Object.keys(by).map(function (k) { return by[k]; }));
  }
  function sortNeeds(a) { return a.sort(function (x, y) { return (y.n - y.ok) - (x.n - x.ok) || x.ok / x.n - y.ok / y.n || x.k.localeCompare(y.k, "tr"); }); }
  /* dönem boyunca: en az 2 kez ve denemelerinin yarısından çoğunda takıldığı konular */
  function termNeeds(games, pid) {
    var by = {};
    list(games).forEach(function (g) { (g.players || []).forEach(function (p) { if (pid && p.pid !== pid) return; (p.tops || []).forEach(function (t) { var r = by[t.k] = by[t.k] || { k: t.k, ok: 0, n: 0 }; r.ok += t.ok; r.n += t.n; }); }); });
    return sortNeeds(Object.keys(by).map(function (k) { return by[k]; }).filter(function (r) { var m = r.n - r.ok; return m >= 2 && m * 2 >= r.n; }));
  }
  /* Adil lig puanı: küçük takımdaki daha sık sıra alır. Puan × (takımının kişi sayısı ÷ ortalama takım boyu). Yazma puanı takım boyundan etkilenmez, aynen eklenir. */
  function fair(s) {
    var n = {}, tot = 0, out = {}, ks = Object.keys(s.players).filter(function (k) { return s.players[k].cards > 0; });
    ks.forEach(function (k) { var t = s.players[k].team; n[t] = (n[t] || 0) + 1; tot++; });
    var avg = tot / (Object.keys(n).length || 1);
    ks.forEach(function (k) { var p = s.players[k], w = p.ws || 0; out[k] = Math.max(0, Math.round(((p.score - w) * n[p.team] / avg + w) * 10) / 10); });
    return out;
  }
  /* Aralıklı tekrar: takılınan cümle en az 5 gün sonra döner; o zaman hatasız bilinirse 14 gün sonra bir kez daha, sonra biter. Takılınırsa baştan. */
  var DAY = 864e5;
  function cards(s) { // oyunda sorulan cümleler: kaç kez takıldı, hangisi hatasız bilindi
    var m = {}, miss = [], hit = [];
    (s.log || []).forEach(function (l) { var a = s.cards[l[1]].ans; m[a] = (m[a] || 0) + (l[2] ? 0 : 1); });
    Object.keys(m).forEach(function (a) { if (m[a]) miss.push([a, m[a]]); else hit.push(a); });
    return { miss: miss, hit: hit };
  }
  function due(games, now) { // sırası gelen cümleler, en çok takılınan önce
    var T = {}, day = function (ms, n) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime() + n * DAY - 2 * 36e5; };
    list(games).reverse().forEach(function (g) {
      (g.miss || []).forEach(function (x) { T[x[0]] = { a: x[0], n: x[1], step: 1, due: day(g.at, 5) }; });
      (g.hit || []).forEach(function (a) { var t = T[a]; if (!t || g.at < t.due) return; if (t.step === 2) delete T[a]; else { t.step = 2; t.due = day(g.at, 14); } });
    });
    return Object.keys(T).map(function (a) { return T[a]; }).filter(function (t) { return t.due <= now; }).sort(function (x, y) { return y.n - x.n || x.due - y.due; }).map(function (t) { return t.a; });
  }
  /* Dönen kartlar desteyi uzatmaz: önce eski konu (REVIEW) kartlarının, yetmezse başka kartların yerine girer. En fazla beşte biri. */
  function mix(picked, back, rnd) {
    rnd = rnd || Math.random; var qs = picked.filter(function (c) { return c.t !== "ACTION"; }), max = Math.floor(qs.length / 5), rep = back.slice(0, max), has = {}, inn = {};
    rep.forEach(function (c) { has[c.ans] = 1; }); qs.forEach(function (c) { inn[c.ans] = 1; });
    var add = rep.filter(function (c) { return !inn[c.ans]; }), out = picked.slice(), can = qs.filter(function (c) { return !has[c.ans] && c.t !== "TABOO" && c.t !== "DRAW"; });
    can.sort(function () { return rnd() - .5; }); can = can.filter(function (c) { return c.t === "REVIEW"; }).concat(can.filter(function (c) { return c.t !== "REVIEW"; }));
    add.forEach(function (c, i) { if (can[i]) out[out.indexOf(can[i])] = c; });
    return { cards: out, rep: rep.filter(function (c) { return out.indexOf(c) >= 0 || inn[c.ans]; }).map(function (c) { return c.ans; }) };
  }
  function result(s, topic) { // biten oyundan lig kaydı; hiç kart görmeyen (çıkmış) yazılmaz
    var lp = fair(s);
    var q = cards(s);
    return { at: s.at, deck: s.deck, miss: q.miss, hit: q.hit, calm: !!s.calm, teams: s.calm ? [] : s.teamIds.map(function (t) { return { id: t, score: s.teams[t].score }; }),
      players: Object.keys(s.players).filter(function (k) { return s.players[k].cards > 0; }).map(function (k) { var p = s.players[k]; return { pid: k, name: p.name, team: p.team, score: p.score, lp: lp[k], cards: p.cards, tops: topic ? needs(s, topic, k) : [] }; }) };
  }
  function norm(n) { return String(n || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr"); }
  function findName(roster, name) { var n = norm(name); return Object.keys(roster || {}).filter(function (k) { return norm(roster[k].name) === n; })[0] || null; }
  var api = { due: due, mix: mix, cards: cards, rank: rank, table: table, weeks: weeks, weekStart: weekStart, list: list, result: result, needs: needs, fair: fair, winner: winner, termNeeds: termNeeds, findName: findName, norm: norm };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CBLeague = api;
})(this);
