import test from "node:test";
import assert from "node:assert/strict";
import { Table, enter, rooms, tickets, TAKEOVER, RESERVE } from "../relay/tables.mjs";

function socket(){
  return {readyState:1,send(text){ this.last=JSON.parse(text).state },close(code){this.code=code;this.readyState=3}};
}
function start(t){
  t.mock.timers.enable({apis:["Date","setTimeout"],now:1800000000000});
  const host=socket(),friend=socket(),third=socket();
  const table=new Table(host,{name:"host"});
  t.after(()=>{if(rooms.has(table.code))table.close()});
  for(const ws of [friend,third]){
    table.add(ws,{name:"guest"});
    table.action(ws.player,{action:"ready",revision:table.rev});
  }
  table.action(host.player,{type:"start",revision:table.rev});
  return {table,host,friend,third};
}
test("ordinary sales skip empty seats, respect other choices and pass atomically",t=>{
  const {table,host,friend,third}=start(t);
  const g=table.game;
  g.phase="卖";
  g.hands=[["♠Q","♥A"],["♦J","♣10"],["♥5"],["♠2"]];
  g.ready.fill(false);
  g.pending=g.hands.map(()=>[]);
  table.schedule();
  const revision=table.rev;
  const send=(ws,action,card)=>table.action(ws.player,{action,card,revision});
  assert.equal(third.last.game.ready[2],true);
  send(third,"sell","♦J");
  send(host,"sell","♠Q");
  send(host,"sell","♥A");
  assert.deepEqual(host.last.game.pending[0],["♠Q","♥A"]);
  assert.deepEqual(friend.last.game.pending[0],[]);
  send(host,"pass");
  send(host,"sell","♠Q");
  assert.equal(g.phase,"卖");
  send(friend,"sell","♦J");
  send(friend,"ready");
  send(friend,"ready");
  assert.equal(g.phase,"出牌");
  assert.deepEqual(g.sales,{"♦J":{owner:1,type:"卖",factor:2}});
  assert.equal(g.trick.length,0);
});

test("private hand, membership and the same seat after network loss",t=>{
  const {table,host,friend}=start(t);
  const token=friend.last.token;
  assert.notEqual(token,host.last.token);
  assert.ok(friend.last.game.hands[0].every(c=>!c));
  const id=table.players[1];
  const duplicate=socket();
  enter(duplicate,{version:2,type:"join",code:table.code});
  assert.equal(duplicate.code,4004);
  table.leave(id);
  assert.equal(host.last.presence[1],"away");
  t.mock.timers.tick(TAKEOVER-1);
  assert.equal(host.last.presence[1],"away");
  t.mock.timers.tick(2);
  assert.equal(host.last.presence[1],"bot");
  const back=socket();
  enter(back,{version:2,type:"resume",token});
  assert.equal(back.player,id);
  assert.equal(host.last.presence[1],"online");
  table.leave(back.player,true);
  assert.equal(host.last.presence[1],"bot");
  t.mock.timers.tick(RESERVE);
  assert.ok(!tickets.has(token));
});
test("host transfer requires both a finished match and 120 seconds offline",t=>{
  const {table,host,friend,third}=start(t);
  const token=host.last.token;
  table.leave(host.player);
  t.mock.timers.tick(TAKEOVER+1);
  assert.equal(table.host,0);
  table.game.over=true;
  table.game.phase="结算";
  table.schedule();
  assert.equal(table.host,1);
  const back=socket();
  enter(back,{version:2,type:"resume",token});
  assert.equal(table.host,1);
  table.action(back.player,{type:"start",revision:table.rev});
  assert.equal(table.game.over,true);
  table.action(friend.player,{type:"start",revision:table.rev});
  assert.equal(table.game.over,false);
  assert.equal(third.last.host,1);
});
test("final table passes to earliest online guest; quitting disables rematch",t=>{
  const {table,host,friend,third}=start(t);
  table.game.over=true;
  table.game.phase="结算";
  table.leave(host.player);
  t.mock.timers.tick(TAKEOVER-1);
  assert.equal(table.host,0);
  t.mock.timers.tick(2);
  assert.equal(friend.last.host,1);
  assert.equal(friend.last.rematchBlocked,"");
  table.leave(third.player,true);
  assert.ok(friend.last.rematchBlocked);
  table.action(friend.player,{type:"start",revision:table.rev});
  assert.equal(table.game.over,true);
});
test("only the host can restart without approval, and a guest can request it",t=>{
  const {table,host,friend}=start(t);
  table.game.over=true;table.game.phase="结算";
  table.schedule();
  table.action(friend.player,{action:"ready",revision:table.rev});
  assert.equal(host.last.prepared[1],true);
  assert.equal(host.last.prepared[2],false);
  table.action(host.player,{type:"start",revision:table.rev});
  assert.equal(table.game.over,false);
  assert.deepEqual(table.game.totals,[0,0,0,0]);
});
