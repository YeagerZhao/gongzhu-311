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
function lobby(t){
  t.mock.timers.enable({apis:["Date","setTimeout"],now:1800000000000});
  const host=socket(),guest=socket();
  const table=new Table(host,{name:"host"});
  t.after(()=>{if(rooms.has(table.code))table.close()});
  table.add(guest,{name:"guest"});
  return {host,guest,table};
}
test("lobby resume keeps the invitation, own profile and ready state",t=>{
  const {table,host,guest}=lobby(t);
  const {code,token}=host.last;
  table.action(guest.player,{action:"ready",revision:0});
  table.action(guest.player,{type:"profile",seat:0,name:" 喵 ",avatar:5});
  table.action(guest.player,{type:"profile",name:"wrong",avatar:8});
  table.action(guest.player,{type:"profile",name:" ",avatar:3});
  assert.deepEqual(host.last.names,["host","喵","",""]);
  assert.equal(host.last.avatars[1],5);
  assert.equal(host.last.prepared[1],true);
  table.leave(host.player);
  assert.equal(guest.last.presence[0],"away");
  t.mock.timers.tick(TAKEOVER-1);
  const back=socket();
  enter(back,{version:2,type:"resume",token});
  t.mock.timers.tick(RESERVE);
  assert.equal(back.last.code,code);
  assert.equal(back.last.host,0);
  assert.equal(back.last.prepared[1],true);
  table.action(back.player,{type:"start",revision:0});
  const before=guest.last.game.deadline;
  table.action(back.player,{type:"profile",name:"新名",avatar:7});
  assert.equal(guest.last.names[0],"新名");
  assert.equal(guest.last.game.deadline,before);
});
test("lobby handover follows online join order and supports a host outside seat zero",t=>{
  const {table,host,guest}=lobby(t);
  const {code,token}=host.last;
  const third=socket();
  table.add(third,{name:"third"});
  table.leave(guest.player);
  table.leave(host.player);
  t.mock.timers.tick(TAKEOVER-1);
  assert.equal(third.last.host,0);
  t.mock.timers.tick(1);
  assert.equal(third.last.host,2);
  const back=socket();
  enter(back,{type:"resume",version:2,token});
  assert.equal(back.last.host,2);
  assert.equal(back.last.prepared[0],false);
  table.leave(back.player,true);
  table.action(third.player,{type:"kick",seat:1,name:"guest"});
  assert.notEqual(table.code,code);
  const next=socket();
  enter(next,{version:2,type:"join",code:table.code});
  assert.equal(next.last.me,0);
  assert.equal(next.last.prepared[0],false);
  table.action(next.player,{action:"ready",revision:0});
  table.action(third.player,{type:"start",revision:0});
  assert.ok(next.last.game);
  assert.equal(next.last.host,2);
});
test("explicit lobby exit passes the room immediately, empty rooms expire",t=>{
  const {table,host,guest}=lobby(t);
  const code=table.code;
  table.leave(host.player,true);
  assert.equal(guest.last.host,1);
  assert.equal(guest.last.code,code);
  assert.equal(guest.last.names[0],"");
  table.leave(guest.player,true);
  t.mock.timers.tick(RESERVE-1);
  const friend=socket();
  enter(friend,{version:2,type:"join",code});
  assert.equal(friend.last.me,friend.last.host);
  table.leave(friend.player);
  t.mock.timers.tick(RESERVE);
  assert.ok(!rooms.has(code));
  assert.ok(!tickets.has(friend.last.token));
});

test("quick sales wait for eligible seats only; private decisions and five-second timeout",t=>{
  const {table,host,friend}=start(t);
  const g=table.game;
  Object.assign(g,{phase:"天",deadline:Date.now()+5000,sales:{},ready:[false,false,false,false],pending:[[],[],[],[]],
    hands:[["♠Q","♥A"],["♦J","♦8"],["♠5","♠6"],["♣2","♣10"]]});
  table.schedule();
  table.action(host.player,{action:"sell",card:"♠Q",revision:table.rev});
  assert.deepEqual(friend.last.game.pending.flat(),[]);
  t.mock.timers.tick(2300);
  assert.equal(g.phase,"天");
  table.action(friend.player,{action:"ready",revision:table.rev});
  assert.equal(g.phase,"发牌");
  t.mock.timers.tick(1801);
  assert.equal(g.phase,"地");
  assert.equal(g.deadline,Date.now()+5000);
  t.mock.timers.tick(4999);
  assert.equal(g.phase,"地");
  t.mock.timers.tick(2);
  assert.equal(g.phase,"卖");
  assert.equal(g.sales["♥A"],undefined);
});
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
