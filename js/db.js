/* Veri katmanı: Firebase Realtime Database; ?local=1 ile aynı tarayıcıda çevrimdışı deneme */
(function () {
  "use strict";
  var CONFIG = {
    apiKey: "AIzaSyB9EwmUyyBSzsNF8EekkoYJE0C5kH4363Y",
    authDomain: "card-battles-71f13.firebaseapp.com",
    databaseURL: "https://card-battles-71f13-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "card-battles-71f13",
    storageBucket: "card-battles-71f13.firebasestorage.app",
    messagingSenderId: "823615263588",
    appId: "1:823615263588:web:d325a8962b0fc302b22071"
  };
  var local = /[?&]local=1/.test(location.search) || !window.firebase;
  if (!local) {
    firebase.initializeApp(CONFIG);
    var r = firebase.database();
    window.CB_DB = {
      mode: "firebase",
      on: function (p, cb) { r.ref(p).on("value", function (s) { cb(s.val()); }); },
      set: function (p, v, cb) { r.ref(p).set(v).then(function () { cb && cb(); }); },
      child: function (p, k, v) { r.ref(p + "/" + k).set(v); },
      remove: function (p) { r.ref(p).remove(); },
      push: function (p, v) { r.ref(p).push(v); },
      transaction: function (p, fn, cb) { r.ref(p).transaction(fn).then(function (res) { cb && cb(res.committed); }); },
      lastChild: function (p, cb) { r.ref(p).orderByKey().limitToLast(1).once("value").then(function (s) { var k = null, v = null; s.forEach(function (c) { k = c.key; v = c.val(); }); cb(k, v); }); }
    };
    return;
  }
  /* Yerel mod: localStorage + storage olayı (aynı tarayıcıdaki sekmeler arasında) */
  var P = "cbl:", subs = {};
  function get(p) { try { var v = localStorage.getItem(P + p); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function put(p, v) { try { if (v == null) localStorage.removeItem(P + p); else localStorage.setItem(P + p, JSON.stringify(v)); } catch (e) {} fire(p); }
  function fire(p) { (subs[p] || []).forEach(function (cb) { cb(get(p)); }); }
  function kids(p) { if (!subs[p]) return; var o = {}, pre = P + p + "//"; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(pre) === 0) o[k.slice(pre.length)] = JSON.parse(localStorage.getItem(k)); } subs[p].forEach(function (cb) { cb(o); }); }
  window.addEventListener("storage", function (e) { if (!e.key || e.key.indexOf(P) !== 0) return; var i = e.key.indexOf("//"); if (i > 0) kids(e.key.slice(P.length, i)); else fire(e.key.slice(P.length)); });
  var n = 0;
  window.CB_DB = {
    mode: "local",
    on: function (p, cb) { (subs[p] = subs[p] || []).push(cb); setTimeout(function () { cb(get(p)); }, 0); },
    set: function (p, v, cb) { put(p, v); cb && setTimeout(cb, 0); },
    child: function (p, k, v) { localStorage.setItem(P + p + "//" + k, JSON.stringify(v)); kids(p); }, // her çocuk ayrı satır, Firebase gibi
    remove: function (p) { var parts = p.split("/"), k = parts.pop(), base = parts.join("/"); var o = get(base) || {}; delete o[k]; put(base, o); },
    push: function (p, v) { var o = get(p) || {}; o[String(Date.now()).padStart(15, "0") + "_" + (n++)] = v; put(p, o); },
    transaction: function (p, fn, cb) { var nv = fn(get(p)); if (nv !== undefined) put(p, nv); cb && cb(nv !== undefined); },
    lastChild: function (p, cb) { var o = get(p) || {}, ks = Object.keys(o).sort(); var k = ks.length ? ks[ks.length - 1] : null; cb(k, k ? o[k] : null); }
  };
})();
