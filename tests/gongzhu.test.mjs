import test from "node:test";
import assert from "node:assert/strict";
import {deal, move, advance, legal, view, score, seats, special, ranks, botCard, botSale, options} from "../src/app/gongzhu/game.ts";

test("score including zero hearts, stacked multipliers and sweep",()=>{
  const all=ranks.map(r=>"♥"+r);
  const sold={"♥A":{factor:2},"♠Q":{factor:4},"♣10":{factor:2}};
  assert.equal(score(["♥A","♥5","♥3","♥2"],{}).points,-60);
  assert.equal(score(["♥A","♣10"],{"♥A":{factor:2}}).points,-200);
  assert.equal(score(["♠Q","♣10"],sold).points,-1600);
  assert.equal(score(["♦J"],sold).points,100);
  assert.equal(score(all,sold).points,400);
  assert.equal(score([...all,...special.slice(0,3)],sold).tag,"大齐");
  for(const factor of [1,2,4]){
    assert.equal(score(["♣10"],{"♣10":{factor}}).points,50*factor);
    assert.equal(score(["♣10","♥2"],{"♣10":{factor}}).points,0);
  }
});
test("protect first lead but allow lone suit and unrelated discard",()=>{
  const g=deal();
  Object.assign(g,{turn:0,phase:"出牌",sales:{"♠Q":{owner:0,factor:2,type:"卖"}}});
  g.hands[0]=["♠6","♠Q","♥4"];
  assert.deepEqual(legal(g),["♠6","♥4"]);
  g.trick=[{seat:3,card:"♠A"}];
  assert.deepEqual(legal(g),["♠6"]);
  assert.equal(move(g,0,{action:"play",card:"♠Q"}),false);
  assert.equal(move(g,1,{action:"play",card:"♠6"}),false);
  g.trick[0].card="♦5";
  assert.ok(legal(g).includes("♠Q"));
  g.trick[0].card="♠5";
  g.hands[0].shift();
  assert.deepEqual(legal(g),["♠Q"]);
  g.hands[0].push("♠8");g.led.push("♠");
  assert.equal(legal(g).length,2);
});
test("private first cards, simultaneous clocks and forced fourth hidden until dealt",()=>{
  const g=deal();
  g.hands=[["♠Q"],["♦J"],["♣10"],[...ranks.slice(0,12).map(r=>"♥"+r),"♥A"]];
  for(const i of [0,1,2]) assert.ok(move(g,i,{action:"sell",card:special[i]}));
  const v=view(g,3);
  assert.deepEqual(v.hands,[[""],[""],[""],["♥2"]]);
  assert.equal(v.turn,-1);
  assert.deepEqual(v.pending.flat(),[]);
  advance(g,g.deadline-1);assert.equal(g.phase,"天");
  advance(g,g.deadline);assert.equal(g.phase,"发牌");
  assert.equal(view(g,2).sales["♥A"],undefined);
  advance(g,g.deadline);assert.equal(g.phase,"地");
  assert.equal(g.sales["♥A"].factor,2);
  assert.deepEqual(options(g,3),[]);
  assert.equal(g.sales["♠Q"].factor,4);
});
test("earth and regular sales, multiple cards by same seller",()=>{
  const g=deal();
  g.hands[0]=["♠Q","♦J","♣10","♥A"];
  advance(g,g.deadline);advance(g,g.deadline);
  assert.deepEqual(options(g,0),["♥A"]);
  move(g,0,{action:"sell",card:"♥A"});advance(g,g.deadline);
  for(const card of ["♠Q","♣10"]) move(g,0,{action:"sell",card});
  for(const i of seats) move(g,i,{action:"ready"});
  assert.equal(g.phase,"出牌");
  assert.equal(g.sales["♥A"].factor,4);
  assert.equal(g.sales["♦J"].type,"强");
});
test("all 52 cards played, 16 scoring cards, new leader gets pig",()=>{
  const g=deal();
  assert.equal(new Set(g.hands.flat()).size,52);
  assert.ok(g.hands[g.turn].includes("♠2"));
  for(let n=0;n<4;n++){
    if(g.phase==="出牌") break;
    for(const i of seats) botSale(g,i);
    advance(g,g.deadline);
  }
  const seen=new Set();
  for(let n=0;n<52;n++){
    const card=botCard(g);
    assert.ok(move(g,g.turn,{action:"play",card}));
    seen.add(card);
    if(n%4===3) advance(g,g.deadline);
  }
  assert.equal(seen.size,52);
  assert.equal(g.pile.flat().length,16);
  assert.equal(g.phase,"结算");
  const next=deal(g);
  assert.deepEqual(next.totals,g.totals);
  assert.ok(g.pile[next.turn].includes("♠Q"));
});
test("simultaneous losses and sweep independently finish the match",()=>{
  for(const sweep of [false,true]){
    const g=deal();
    Object.assign(g,{phase:"出牌",turn:0,count:12});
    g.hands=[["♣7"],["♣K"],["♣8"],["♠Q"]];
    if(sweep) g.pile[1]=[...ranks.map(r=>"♥"+r),"♦J","♣10"];
    else {g.totals=[-950,-920,0,0];g.pile[0]=["♥A"];}
    for(const i of seats) move(g,i,{action:"play",card:g.hands[i][0]});
    advance(g,g.deadline);
    assert.ok(g.over);
    if(sweep) assert.equal(g.results[1].tag,"大齐");
    else assert.deepEqual(g.totals,[-1000,-1020,0,0]);
  }
});
