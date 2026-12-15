import test from "node:test";
import assert from "node:assert/strict";
import {deal, move, advance, legal, view, score, wonMatch, pigKind, liveScore, preparePracticeSale, seats, special, ranks, botCard, botSale, options} from "../src/app/gongzhu/game.ts";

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
test("fourth play updates the live total immediately and settlement applies the round once",()=>{
  const g=deal();
  Object.assign(g,{phase:"出牌",count:11,turn:0,totals:[-200,0,0,0]});
  g.hands=[["♠A","♦A"],["♠5","♦9"],["♣10","♥2"],["♠6","♦3"]];
  for(const i of seats) move(g,i,{action:"play",card:g.hands[i][0]});
  assert.deepEqual(liveScore(g,0),{round:50,total:-150,tag:"空变"});
  assert.equal(g.totals[0],-200);
  advance(g,g.deadline);
  for(const i of seats) move(g,i,{action:"play",card:g.hands[i][0]});
  assert.deepEqual(liveScore(g,0),{round:0,total:-200,tag:""});
  advance(g,g.deadline);
  assert.equal(liveScore(g,0).total,-200);
});

test("live scores include sale values and transformer, then reverse all hearts at full red",()=>{
  const g=deal();
  g.sales={"♥A":{factor:2},"♣10":{factor:4},"♦J":{factor:4}};
  g.totals[1]=120;
  g.pile[1]=["♦J","♣10",...ranks.slice(1).map(r=>"♥"+r)];
  assert.equal(liveScore(g,1).total,120);
  g.pile[1].push("♥2");
  assert.deepEqual(liveScore(g,1),{round:6400,total:6520,tag:"全红"});
});

test("practice skips idle clocks and resolves bot sales at the right tier",t=>{
  t.mock.method(Math,"random",()=>0.1);
  const g=deal();
  g.hands=[["♠2","♣3","♦5"],["♠Q","♣5","♥5"],["♠3","♣10","♥A"],["♠4","♦J","♦6"]];
  preparePracticeSale(g,100);
  assert.equal(g.phase,"发牌");
  assert.equal(g.deadline,1900);
  assert.equal(g.sales["♠Q"].type,"天");
  advance(g,1900);preparePracticeSale(g,1900);
  assert.equal(g.phase,"出牌");
  assert.equal(g.sales["♥A"].type,"地");
  assert.equal(g.sales["♣10"].type,"卖");
  assert.equal(g.sales["♦J"].type,"卖");
  assert.equal(g.deadline,121900);
});

test("practice offers 5s heaven and 5s earth choices, passes, and the forced fourth sale",t=>{
  t.mock.method(Math,"random",()=>0.1);
  const g=deal(undefined,0);
  g.hands=[["♦J","♠3","♥A"],["♠Q","♣5","♥5"],["♠4","♠5","♣10"],["♣4","♥6","♦5"]];
  preparePracticeSale(g,0);
  assert.equal(g.phase,"天");
  assert.equal(g.deadline,5000);
  assert.ok(move(g,0,{action:"ready"},50,true));
  assert.equal(g.deadline,1850);
  assert.equal(g.sales["♦J"],undefined);
  advance(g,1850);preparePracticeSale(g,1850);
  assert.equal(g.phase,"地");
  assert.equal(g.deadline,6850);
  assert.ok(move(g,0,{action:"sell",card:"♥A"},2000,true));
  assert.equal(g.sales["♥A"].factor,4);
  assert.equal(g.sales["♦J"].type,"强");
  assert.equal(g.phase,"出牌");
});

test("practice waits for the last human card before resolving simultaneous sales",t=>{
  t.mock.method(Math,"random",()=>0.1);
  for(const action of ["sell","pass","timeout"]){
    const g=deal(undefined,0);
    g.phase="卖";
    g.hands=[["♠Q","♠2"],["♥A","♣3"],["♦J","♣4"],["♣10","♣5"]];
    g.deadline=15100;
    preparePracticeSale(g,100);
    assert.equal(g.phase,"卖");
    assert.equal(g.deadline,15100);
    assert.deepEqual(options(g,0),["♠Q"]);
    assert.deepEqual(view(g,0).sales,{});
    if(action==="timeout") advance(g,15100);
    else {
      if(action==="sell") assert.ok(move(g,0,{action:"sell",card:"♠Q"},200,true));
      assert.ok(move(g,0,{action:"ready"},300,true));
    }
    assert.equal(g.sales["♠Q"].type,action==="sell"?"卖":"强");
    assert.equal(g.phase,"出牌");
  }
});

test("practice bots can pass, reconsider in a later phase and choose cards independently",t=>{
  const g=deal(undefined,0);
  g.hands=[["♠2","♣10","♠5"],["♠Q","♦J","♠4"],["♣5","♣4","♥A"],["♠3","♦4","♥4"]];
  const draws=[0.7,0.8,0.2,0.9,0.3];
  const random=t.mock.method(Math,"random",()=>draws.shift());
  preparePracticeSale(g,0);
  advance(g,1800);
  preparePracticeSale(g,1800);
  assert.equal(g.phase,"卖");
  assert.deepEqual(g.sales,{});
  assert.deepEqual(g.pending,[[],["♠Q"],["♥A"],[]]);
  preparePracticeSale(g,1900);
  assert.equal(random.mock.callCount(),5);
  assert.ok(move(g,0,{action:"ready"},2000,true));
  assert.equal(g.phase,"出牌");
  assert.deepEqual(Object.keys(g.sales),["♠Q","♥A"]);
});

test("empty phases leave at three seconds on the five-second clock",()=>{
  const g=deal(undefined,0);
  g.hands=[["♠2","♦J","♦2"],["♠3","♥A","♦3"],["♣3","♠Q","♦4"],["♥3","♣10","♦5"]];
  for(const phase of ["天","地"]){
    preparePracticeSale(g,g.deadline-5000);
    advance(g,g.deadline-3001);
    assert.equal(g.phase,phase);
    advance(g,g.deadline-3000);
    assert.equal(g.phase,phase==="天"?"发牌":"卖");
    if(phase==="天")advance(g,g.deadline);
  }
});
test("120s timeout plays one legal card using the bot strategy and resets for the next turn",()=>{
  const g=deal();
  g.phase="卖";g.turn=0;
  for(const i of seats) move(g,i,{action:"ready"},100);
  assert.equal(g.deadline,120100);
  const expected=botCard(g);
  advance(g,120099);assert.equal(g.trick.length,0);
  advance(g,120100);
  assert.deepEqual(g.trick,[{seat:0,card:expected,auto:true}]);
  assert.equal(g.deadline,240100);
  assert.equal(move(g,0,{action:"play",card:g.hands[0][0]},120101),false);
  for(const i of [1,2,3]) assert.ok(move(g,i,{action:"play",card:botCard(g)},120110+i));
  const next=g.deadline;
  advance(g,next);assert.equal(g.deadline,next+120000);
  assert.equal(g.trick.length,0);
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
  for(const i of [0,1]) assert.ok(move(g,i,{action:"sell",card:special[i]}));
  const v=view(g,3);
  assert.deepEqual(v.hands,[[""],[""],[""],["♥2"]]);
  assert.equal(v.turn,-1);
  assert.equal(move(g,0,{action:"ready"}),false);
  assert.equal(g.phase,"天");
  assert.deepEqual(v.ready,[false,false,false,false]);
  assert.deepEqual(v.pending.flat(),[]);
  advance(g,g.deadline-1);assert.equal(g.phase,"天");
  assert.ok(move(g,2,{action:"sell",card:special[2]},g.deadline-1));assert.equal(g.phase,"发牌");
  assert.equal(view(g,2).sales["♥A"],undefined);
  advance(g,g.deadline);assert.equal(g.phase,"地");
  assert.equal(g.sales["♥A"].factor,2);
  assert.deepEqual(options(g,3),[]);
  assert.equal(g.sales["♠Q"].factor,4);
});
test("earth and regular sales, multiple cards by same seller",()=>{
  const g=deal();
  g.hands=[["♠Q","♦J","♣10","♥A"],["♥3"],["♦2"],["♠8"]];
  advance(g,g.deadline);advance(g,g.deadline);
  assert.deepEqual(options(g,0),["♥A"]);
  move(g,0,{action:"sell",card:"♥A"});assert.equal(g.phase,"卖");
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
    if(g.phase!=="出牌") advance(g,g.deadline);
  }
  const seen=new Set();
  for(let n=0;n<52;n++){
    const card=botCard(g);
    assert.ok(move(g,g.turn,{action:"play",card}));
    seen.add(card);
    if(n%4===3){
      const record=view(g,1).history.at(-1);
      assert.deepEqual(record.plays,g.trick);
      assert.equal(record.winner,g.turn);
      advance(g,g.deadline);
    }
  }
  assert.equal(seen.size,52);
  assert.deepEqual(g.history.flatMap(row=>row.plays.map(p=>p.card)),[...seen]);
  assert.deepEqual(g.pile.flat().sort(),[...ranks.map(r=>"♥"+r),"♠Q","♦J","♣10"].sort());
  assert.equal(g.phase,"结算");
  for(const i of seats) assert.equal(liveScore(g,i).total,g.totals[i]);
  const next=deal(g);
  assert.deepEqual(next.totals,g.totals);
  assert.deepEqual(next.history,[]);
  assert.ok(g.pile[next.turn].includes("♠Q"));
});
test("between deals, wait five seconds and carry scores and the pig holder into the new deal",()=>{
  const g=deal();
  Object.assign(g,{phase:"出牌",turn:0,count:12,totals:[-50,0,0,0]});
  g.hands=[["♠4"],["♠A"],["♠Q"],["♠6"]];
  for(const i of seats) move(g,i,{action:"play",card:g.hands[i][0]});
  const end=g.deadline;
  advance(g,end);
  assert.equal(g.deadline,end+5000);
  advance(g,end+4999);
  assert.equal(g.phase,"结算");
  advance(g,end+5000);
  assert.equal(g.phase,"天");
  assert.equal(g.round,2);
  assert.equal(g.turn,1);
  assert.deepEqual(g.totals,[-50,-100,0,0]);
  assert.equal(g.hands.flat().length,52);
  assert.equal(g.history.length,0);
  assert.equal(g.deadline,end+10000);
});
test("settle the positive threshold only after trick 13, retaining simultaneous losers",()=>{
  for(const [before,other,over] of [[890,0,false],[900,0,true],[910,-900,true]]) {
    const g=deal();
    Object.assign(g,{phase:"出牌",turn:0,count:12,totals:[before,other,0,0]});
    g.pile[1]=["♠Q"];
    g.hands=[["♦A"],["♦J"],["♦5"],["♦6"]];
    for(const i of seats) move(g,i,{action:"play",card:g.hands[i][0]});
    assert.equal(g.over,false);
    advance(g,g.deadline);
    assert.equal(g.over,over);
    assert.equal(wonMatch(g,0),false);
    assert.equal(pigKind(g,0),over?"红猪":"");
    assert.equal(pigKind(g,1),other===-900?"普通猪":"");
    assert.deepEqual(g.totals,[before+100,other-100,0,0]);
  }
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
    advance(g,g.deadline+1000);
    assert.equal(g.phase,"结算");
    assert.equal(g.round,1);
    if(sweep) {assert.equal(g.results[1].tag,"大齐");assert.ok(wonMatch(g,1));}
    else assert.deepEqual(g.totals,[-1000,-1020,0,0]);
  }
});
