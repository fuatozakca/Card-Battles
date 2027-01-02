const L=require('../js/logic.js');const assert=require('assert');
const cards=(()=>{const w={};new Function('window',require('fs').readFileSync(__dirname+'/../decks/a2-superlative.js','utf8'))(w);return w.CB_DECKS['a2-superlative'].cards})();
let seed=1;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
function g(teams){let s=L.newGame({cards,teams});return s}
let s=g(['A','B']);
const R=(a)=>{s=L.reduce(s,Object.assign({rng},a));if(s.cur&&s.cur.hear&&s.cur.wopen)s=L.reduce(s,{type:'lock'});return s};
['a1','a2','a3'].forEach(p=>R({type:'join',pid:p,name:p,team:'A'}));
['b1','b2','b3'].forEach(p=>R({type:'join',pid:p,name:p,team:'B'}));
R({type:'start'});
// deck rules many shuffles
for(let i=0;i<300;i++){const o=L.shuffleDeck(cards,rng);assert(L.deckOk(cards,o));assert.equal(new Set(o).size,cards.length)}
// full game random
let steps=0;
while(!s.ended&&steps<2000){steps++;
 if(!s.cur||s.cur.closed){R({type:'draw'});continue}
 const c=s.cur; const x=rng();
 if(c.dbl&&c.ans===c.drawer&&c.tries===0&&x<0.3) R({type:'half'});
 else if(x<0.45) R({type:'ok'});
 else if(x<0.9) R({type:'no',by:'teacher'});
 else R({type:'show'});
 if(s.cur&&!s.cur.closed&&s.cur.tries>20) R({type:'show'});
 Object.values(s.teams).forEach(t=>assert(t.score>=0,'neg team'));
}
assert(s.ended,'game ended');
const T=L.tables(s);console.log('steps',steps,'teams',JSON.stringify(T.teams),'top',T.players[0]);
// scoring unit tests
function fresh(){s=g(['A','B']);R({type:'join',pid:'a',name:'a',team:'A'});R({type:'join',pid:'b',name:'b',team:'B'});R({type:'join',pid:'a2',name:'a2',team:'A'});
 s.order=cards.map((_,i)=>i).filter(i=>cards[i].t!=='ACTION');s.started=true;s.turn=0;}
fresh();R({type:'draw'});assert.equal(s.cur.drawer,'a');R({type:'ok'});assert.equal(s.players.a.score,2);assert.equal(s.teams.A.score,2);
R({type:'draw'});assert.equal(s.cur.drawer,'b');R({type:'no',by:'b'});assert.equal(s.cur.ans,'a');assert.equal(s.cur.ansTeam,'A');R({type:'ok'});assert.equal(s.players.a.score,3);assert.equal(s.teams.A.score,3);
// student cannot press no for someone else
R({type:'draw'});assert.equal(s.cur.drawer,'a2');const before=s.cur.ans;R({type:'no',by:'b'});assert.equal(s.cur.ans,before);
// pass reaches drawer
R({type:'no',by:'a2'});assert.equal(s.cur.ans,'b');R({type:'no',by:'b'});assert.equal(s.cur.ansTeam,'A');R({type:'show'});assert(s.cur.closed&&s.cur.res==='shown');
// actions
fresh();const iS=cards.findIndex(c=>c.a==='STEAL'),iG=cards.findIndex(c=>c.a==='GIFT'),iO=cards.findIndex(c=>c.a==='OOPS'),iD=cards.findIndex(c=>c.a==='DOUBLE');
s.order=[iS,iG,iO,0,1,iD,2,3,4,5];s.pos=0;
R({type:'draw'});assert.equal(s.cur.a,'STEAL');assert.equal(s.teams.A.score,0);// opp 0 -> nothing
R({type:'draw'});assert.equal(s.cur.a,'GIFT');assert.equal(s.teams.A.score,1);assert.equal(s.cur.drawer,'a');
R({type:'draw'});assert.equal(s.cur.a,'OOPS');assert.equal(s.teams.A.score,0);assert.equal(s.teams.B.score,1);
R({type:'draw'});assert.equal(s.cur.drawer,'a');assert.equal(s.cur.type,'q');R({type:'ok'});assert.equal(s.teams.A.score,2);
R({type:'draw'});assert.equal(s.cur.drawer,'b');R({type:'ok'});// B 3
R({type:'draw'});assert(s.cur.dbl,'double');assert.equal(s.cur.ids.length,2);assert.equal(s.cur.drawer,'a2');R({type:'ok'});assert.equal(s.players.a2.score,4);assert.equal(s.teams.A.score,6);
// double half then passer
R({type:'draw'});// B turn normal card
R({type:'ok'});
fresh();s.order=[iD,0,1,2,3];s.pos=0;R({type:'draw'});R({type:'half'});assert.equal(s.players.a.score,2);assert.equal(s.teams.A.score,0);assert.equal(s.cur.ans,'b');R({type:'ok'});assert.equal(s.players.b.score,1);assert.equal(s.teams.B.score,3);
fresh();s.order=[iD,0,1,2,3];s.pos=0;R({type:'draw'});R({type:'no',by:'teacher'});R({type:'ok'});assert.equal(s.players.b.score,2);assert.equal(s.teams.B.score,3);
// gone player skipped
fresh();R({type:'gone',pid:'a'});R({type:'draw'});assert.equal(s.cur.drawer,'a2');
// 3 teams rotation
s=g(['A','B','C']);['A','B','C'].forEach(t=>R({type:'join',pid:t+'1',name:t,team:t}));s.order=cards.map((_,i)=>i).filter(i=>cards[i].t!=='ACTION');s.started=true;s.turn=0;
R({type:'draw'});R({type:'no',by:'teacher'});assert.equal(s.cur.ansTeam,'B');R({type:'no',by:'teacher'});assert.equal(s.cur.ansTeam,'C');R({type:'no',by:'teacher'});assert.equal(s.cur.ansTeam,'A');R({type:'show'});R({type:'draw'});assert.equal(s.cur.team,'B');
console.log('ALL TESTS PASSED');
// pas saf sırayla döner (kartı çekene gelirse o da oynar)
s=g(['A','B']);['a1','a2'].forEach(p=>R({type:'join',pid:p,name:p,team:'A'}));['b1','b2'].forEach(p=>R({type:'join',pid:p,name:p,team:'B'}));
s.order=cards.map((_,i)=>i).filter(i=>cards[i].t!=='ACTION');s.started=true;s.turn=1;
R({type:'draw'});assert.equal(s.cur.drawer,'b1');R({type:'no',by:'teacher'});assert.equal(s.cur.ans,'a1');R({type:'no',by:'teacher'});assert.equal(s.cur.ans,'b1');
R({type:'no',by:'teacher'});assert.equal(s.cur.ans,'a2');R({type:'no',by:'teacher'});assert.equal(s.cur.ans,'b2');R({type:'show'});
console.log('PASS ORDER OK');
/* öteki doğru cevaplar */
(function(){ global.window = global; global.CB_DECKS = {x:{cards:[{t:"SITUATION",s:"s",ans:"He must be tired.",alt:["He must be very tired."]}]}}; 
  delete require.cache[require.resolve("../js/logic.js")]; var L = require("../js/logic.js"), vm=require("vm"), fs=require("fs"), w={CB_DECKS:global.CB_DECKS};
  w.window=w; vm.runInNewContext(fs.readFileSync(__dirname+"/../js/logic.js","utf8"), w); var W=w.CBLogic;
  if (!W.same("he must be very tired","He must be tired.") || W.same("he must be happy","He must be tired.")) throw new Error("ALT eşleşme");
  if (JSON.stringify(W.newGame({cards:global.CB_DECKS.x.cards})).indexOf("alt")>=0) throw new Error("ALT oyun verisine girdi");
  console.log("ALT PASS"); })();
