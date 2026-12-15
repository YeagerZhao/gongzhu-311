import test from "node:test";
import assert from "node:assert/strict";
import {Table} from "../relay/tables.mjs";
import {pigKind,wonMatch,ranks,enchantedDeal,advance,legal,move,score,view,validLoadout,prepareSkills,liveScore} from "../src/app/gongzhu/game.ts";
const table=(...lists)=>enchantedDeal([0,1,2,3].map(i=>({items:lists[i]??[],overload:false})));
const use=(g,i,picks)=>move(g,i,{action:"skill",step:g.phase,picks});
function finish(g){
  Object.assign(g,{count:12,trick:[{seat:0,card:"♠2"}],phase:"收牌"});
  advance(g,g.deadline);
}
test("7/9 slots, force then retract, public effects but private choices",()=>{
  assert.equal(validLoadout({items:[0,1,2,3],overload:false}),false);
  assert.equal(validLoadout({items:[0,1,2,3],overload:true}),true);
  const g=table([0,1,2],[2,2]);
  g.hands=[["♠Q","♠K"],["♦J"],["♣10"],["♥A"]];
  g.sales={"♥A":{owner:3,type:"天",factor:4}};
  g.phase="卖";advance(g,g.deadline);
  const shown=g.deadline;
  assert.equal(g.phase,"公布");
  assert.deepEqual(Object.keys(view(g,1).sales),["♥A"]);
  assert.equal(view(g,1).turn,-1);
  assert(!move(g,0,{action:"skill",step:"强制卖",picks:["yes","",""]},shown-1));
  prepareSkills(g,()=>true,shown-1);
  assert.deepEqual(g.magic.kits[0].spent,[]);
  advance(g,shown-1);assert.equal(g.phase,"公布");
  advance(g,shown);
  assert.equal(g.phase,"强制卖");
  assert.equal(g.deadline-shown,8000);
  assert(use(g,0,["yes","",""]));
  assert.equal(g.sales["♥A"].factor,4);
  assert.equal(g.phase,"技能");
  assert.equal(view(g,1).sales["♠Q"].type,"技");
  assert.equal(Object.keys(view(g,1).sales).length,4);
  assert(!use(g,0,["","♦J",""]));
  assert(use(g,0,["","♠Q","♠Q"]));
  assert(!use(g,0,["","♠Q","♠Q"]));
  assert.deepEqual(view(g,1).pending[0],[]);
  assert.deepEqual(view(g,1).magic.kits[0].items,[0,1,2]);
  assert.deepEqual(view(g,1).magic.kits[0].spent,[0]);
  assert.deepEqual(view(g,1).magic.uses.map(x=>[x.seat,x.id]),[[0,0]]);
  assert.deepEqual(view(g,0).magic.kits[0].spent,[0]);
  assert(use(g,1,["♠Q","♠Q"]));
  assert.deepEqual(view(g,3).magic.uses.map(x=>[x.seat,x.id,x.card]),[
    [0,0,undefined],[0,1,"♠Q"],[0,2,"♠Q"],[1,2,"♠Q"],[1,2,"♠Q"]
  ]);
  assert.equal(g.phase,"出牌");g.turn=0;
  assert(legal(g).includes("♠Q"));
  assert.equal(g.sales["♠Q"].owner,0);
  assert.equal(score(["♠Q"],g.sales,g.magic.boosts).points,-800);
});
test("the first force closes the step, late or simultaneous requests spend nothing",()=>{
  const g=table([0,2],[0],[0],[0]);
  g.phase="卖";advance(g,g.deadline);advance(g,g.deadline);
  const now=g.deadline-7000;
  assert(use(g,1,[""]));assert.equal(g.phase,"强制卖");
  assert(move(g,2,{action:"skill",step:"强制卖",picks:["yes"]},now));
  assert.equal(g.phase,"技能");assert.equal(g.deadline,now+15000);
  assert.equal(Object.keys(g.sales).length,4);
  assert(!move(g,0,{action:"skill",step:"强制卖",picks:["yes",""]},now));
  assert.deepEqual(g.magic.kits.map(k=>k.spent),[[],[],[0],[]]);
  assert.deepEqual(g.magic.uses.map(u=>u.seat),[2]);
});
test("a human sees force before bots and may use or pass without a second wait",()=>{
  for(const choice of ["yes","","timeout"]){
    const g=table([0,2],[0]);
    g.hands=[["♠Q"],["♦J"],["♣10"],["♥A"]];g.phase="卖";
    advance(g,g.deadline);advance(g,g.deadline);prepareSkills(g,i=>i!==0);
    assert.equal(g.phase,"强制卖");assert.deepEqual(view(g,0).pending[1],[]);
    if(choice==="timeout")advance(g,g.deadline);
    else assert(use(g,0,[choice,""]));
    assert.equal(g.phase,"技能");
    assert.deepEqual(g.magic.uses,[{seat:choice==="yes"?0:1,id:0}]);
  }
});
test("multiple bots cannot double spend a force, and all passes save it",()=>{
  const g=table([0],[0],[0],[0]);g.phase="卖";advance(g,g.deadline);advance(g,g.deadline);
  prepareSkills(g,()=>true);assert.equal(g.phase,"出牌");
  assert.equal(g.magic.uses.length,1);
  const p=table([0],[0]);p.phase="卖";advance(p,p.deadline);advance(p,p.deadline);
  assert(use(p,0,[""]));assert(use(p,1,[""]));assert.equal(p.phase,"出牌");assert(!p.magic.uses.length);
});
test("third sale exposes the fourth before rune use, skipping an unnecessary force",()=>{
  const g=table([0,2]);
  g.hands=[["♠Q"],["♦J"],["♣10"],["♥A"]];
  g.pending=[["♠Q"],["♦J"],["♣10"],[]];
  g.phase="卖";
  const end=g.deadline;
  advance(g,end);
  assert.equal(g.deadline-end,2000);
  assert.equal(view(g,0).sales["♥A"].type,"强");
  advance(g,g.deadline);
  assert.equal(g.phase,"技能");
  assert.equal(g.deadline-end,17000);
  assert.deepEqual(g.magic.kits[0].spent,[]);
});
test("blind double does not reveal owner, repeated transformer and heart effects",()=>{
  const g=table([2,2,2]);g.phase="卖";advance(g,g.deadline);
  advance(g,g.deadline);
  assert.equal(g.phase,"技能");
  assert(use(g,0,["♣10","♣10","♥A"]));
  assert.deepEqual(view(g,1).sales,{});
  assert.deepEqual(view(g,1).magic.uses.map(x=>x.card),["♣10","♣10","♥A"]);
  assert.deepEqual(view(g,1).magic.kits[0].spent,[0,1,2]);
  assert.equal(score(["♣10","♥K"],g.sales,g.magic.boosts).points,-640);
});
test("overload before stacked protection and victory before saves",()=>{
  const g=table([3,3,4]);g.magic.kits[0].overload=true;
  g.pile[0]=["♠Q"];g.totals[0]=-850;
  assert.equal(liveScore(g,0).round,-200);
  finish(g);assert.equal(g.totals[0],-850);assert.equal(g.over,false);
  assert.deepEqual(g.magic.uses,[{seat:0,id:3}]);
  const w=table([4],[4]);w.totals=[-1000,1000,0,0];
  w.pile[1]=[...ranks.map(r=>"♥"+r),"♠Q","♦J","♣10"];finish(w);
  assert(wonMatch(w,1));assert.equal(pigKind(w,1),"");assert.equal(pigKind(w,0),"普通猪");
  assert.equal(w.over,true);assert.equal(w.phase,"结算");
});
test("four mixed penalties end together if anyone declines, without spending a lamp",()=>{
  const g=table([4],[4],[4],[4]);g.totals=[1000,-1000,1150,-1220];finish(g);
  assert.equal(g.phase,"续局");
  assert.deepEqual([0,1,2,3].map(i=>pigKind(g,i)),["红猪","普通猪","红猪","普通猪"]);
  for(const i of [0,1,2])assert(use(g,i,["yes"]));
  assert.deepEqual(view(g,3).magic.uses,[]);
  assert(use(g,3,[""]));assert(g.over);assert(g.magic.kits.every(k=>!k.spent.length));assert(!g.magic.uses.length);
});
test("mixed penalties can continue only unanimously, then clear the round log but not spent slots",()=>{
  const g=table([4,4],[4]);g.totals=[1000,-1000,0,0];finish(g);
  assert(use(g,0,["yes",""]));assert(use(g,1,["yes"]));assert(!g.over);
  assert.deepEqual(g.magic.uses,[{seat:0,id:4},{seat:1,id:4}]);
  advance(g,g.deadline);assert.deepEqual(g.magic.uses,[]);assert.deepEqual(view(g,2).magic.kits[0].spent,[0]);
  finish(g);assert.equal(g.phase,"结算");assert(g.over);assert.deepEqual(g.magic.kits[0].spent,[0]);
});
test("a red pig can use one lamp, or lose on timeout",()=>{
  const g=table([4,4]);g.totals[0]=1000;finish(g);assert(use(g,0,["yes",""]));
  assert(!g.over);advance(g,g.deadline);finish(g);advance(g,g.deadline);
  assert(g.over);assert.deepEqual(g.magic.kits[0].spent,[0]);
});
test("each rescue spends one per loser only on unanimity and carries over",()=>{
  const g=table([4,4],[4,4]);g.pile[2]=["♠Q"];g.totals=[-1010,-1000,0,0];finish(g);
  assert.equal(g.phase,"续局");use(g,0,["yes",""]);use(g,1,["","yes"]);
  assert(!g.over);advance(g,g.deadline);assert.equal(g.round,2);
  assert.deepEqual(g.magic.kits[0].spent,[0]);finish(g);
  assert.equal(g.phase,"续局");assert(!use(g,0,["yes",""]));
  use(g,0,["","yes"]);advance(g,g.deadline);
  assert(g.over);assert.deepEqual(g.magic.kits[0].spent,[0]);
  const one=table([4]);one.totals=[-1001,-1002,0,0];finish(one);assert(one.over);
});
test("bot skill steps resolve with no passenger input",()=>{
  const g=table([],[0,2,4],[1,2,3],[2,2,4]);g.phase="卖";advance(g,g.deadline);
  prepareSkills(g,i=>i>0);assert.equal(g.phase,"公布");
  advance(g,g.deadline);
  prepareSkills(g,i=>i>0);assert.equal(g.phase,"出牌");
});
test("host controls mode, readiness, private kits and in-game lock",t=>{
  const ws=()=>({readyState:1,send(data){this.state=JSON.parse(data).state},close(){}});
  const a=ws(),b=ws(),r=new Table(a,{});t.after(()=>r.close());r.add(b,{});
  const send=(p,m)=>r.action(p.player,{revision:r.rev,...m});
  send(b,{type:"mode",advanced:true});assert.equal(r.advanced,false);
  send(b,{action:"ready"});send(a,{type:"mode",advanced:true});assert(!b.state.prepared[1]);
  send(b,{type:"loadout",loadout:{items:[0,0,0],overload:false}});assert.equal(b.state.loadout.items[1],1);
  send(b,{type:"loadout",loadout:{items:[0,0,0],overload:true}});assert(a.state.flames[1]);
  send(b,{action:"ready"});send(a,{type:"start"});
  assert.deepEqual(a.state.game.magic.kits[1].items,[0,0,0]);
  send(a,{type:"mode",advanced:false});assert(r.advanced);
});
