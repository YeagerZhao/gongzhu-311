import test from "node:test";
import assert from "node:assert/strict";
import {Table} from "../relay/tables.mjs";
import {enchantedDeal,advance,legal,move,score,view,validLoadout,prepareSkills,liveScore} from "../src/app/gongzhu/game.ts";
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
  assert.equal(g.phase,"强制卖");
  assert(use(g,0,["yes","",""]));
  assert.equal(g.sales["♥A"].factor,4);
  assert.equal(g.phase,"技能");
  assert(!use(g,0,["","♦J",""]));
  assert(use(g,0,["","♠Q","♠Q"]));
  assert(!use(g,0,["","♠Q","♠Q"]));
  assert.deepEqual(view(g,1).pending[0],[]);
  assert.deepEqual(view(g,1).magic.kits[0].items,[0,1,2]);
  assert.deepEqual(view(g,1).magic.kits[0].spent,[]);
  assert.deepEqual(view(g,0).magic.kits[0].spent,[0]);
  assert(use(g,1,["♠Q","♠Q"]));
  assert.equal(g.phase,"出牌");g.turn=0;
  assert(legal(g).includes("♠Q"));
  assert.equal(g.sales["♠Q"].owner,0);
  assert.equal(score(["♠Q"],g.sales,g.magic.boosts).points,-800);
});
test("blind double does not reveal owner, repeated transformer and heart effects",()=>{
  const g=table([2,2,2]);g.phase="卖";advance(g,g.deadline);
  assert(use(g,0,["♣10","♣10","♥A"]));
  assert.deepEqual(view(g,0).sales,{});
  assert.equal(score(["♣10","♥K"],g.sales,g.magic.boosts).points,-640);
});
test("overload before stacked protection and victory before saves",()=>{
  const g=table([3,3,4]);g.magic.kits[0].overload=true;
  g.pile[0]=["♠Q"];g.totals[0]=-850;
  assert.equal(liveScore(g,0).round,-200);
  finish(g);assert.equal(g.totals[0],-850);assert.equal(g.over,false);
  const w=table([4]);w.totals=[-1000,1000,0,0];finish(w);
  assert.equal(w.over,true);assert.equal(w.phase,"结算");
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
