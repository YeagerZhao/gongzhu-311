import { randomInt, randomBytes } from "node:crypto";
import { advance, finishQuickSale, nextDeadline, botCard, botSale, deal, move, options, seats, view } from "../src/app/gongzhu/game.ts";

const letters="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_ROOMS=5, TAKEOVER=120000, RESERVE=300000, TTL=5*3600000;
export const rooms=new Map(), tickets=new Map();

export function send(ws,data){
  if(ws?.readyState===1){
    if(ws.bufferedAmount>131072)ws.terminate();
    else ws.send(JSON.stringify(data));
  }
}

export class Table {
  constructor(ws,hello){
    this.players=seats.map(()=>null);
    this.host=0;
    this.sequence=0;
    this.rev=0;
    this.game=null;
    this.blocked=false;
    this.renew();
    this.add(ws,hello);
  }
  renew(){
    let code;
    do{code=Array.from({length:8},()=>letters[randomInt(letters.length)]).join("")}while(rooms.has(code));
    rooms.delete(this.code);
    this.code=code;
    rooms.set(code,this);
    this.expires=Date.now()+TTL;
  }
  add(ws,hello){
    if(this.game)return ws.close(4004);
    const i=this.players.indexOf(null);
    if(i<0)return ws.close(4002);
    const name=typeof hello.name==="string"?hello.name.trim().slice(0,8):"";
    const avatar=Number.isInteger(hello.avatar)&&hello.avatar>=0&&hello.avatar<8?hello.avatar:i;
    const p={table:this,ws,i,name:name||["小猪","小羊","小鹿","小熊"][i],avatar,
      token:randomBytes(24).toString("base64url"),order:this.sequence++,ready:i===this.host};
    this.players[i]=p;
    ws.player=p;
    tickets.set(p.token,p);
    this.lobby();
  }
  firstOnline(){
    return this.players.filter(p=>p?.ws).sort((a,b)=>a.order-b.order)[0];
  }
  lobby(){
    if(this.game)return;
    if(!this.players.some(Boolean))return this.close();
    const host=this.players[this.host];
    if(!host||host.relinquished||(host.offline&&Date.now()-host.offline>=TAKEOVER)){
      const next=this.firstOnline();
      if(next){
        if(host?.relinquished)this.clear(host);
        else if(host)host.ready=false;
        this.host=next.i;
        next.ready=true;
      }else if(!host)this.host=-1;
    }
    this.publish();
  }
  leaveLobby(p,explicit){
    if(explicit&&p.i!==this.host)this.clear(p);
    else{
      p.offline=Date.now();
      p.relinquished=explicit;
      if(p.i===this.host)p.autoTimer=setTimeout(()=>this.lobby(),TAKEOVER);
      p.expiry=setTimeout(()=>{
        this.clear(p);
        this.lobby();
      },RESERVE);
    }
    this.lobby();
  }
  // Offline reservations remain bound to the original seat, never to a nickname or invite.
  resume(ws,p){
    if(p.offline&&Date.now()-p.offline>=RESERVE)return ws.close(4001);
    if(p.ws){p.ws.player=null;p.ws.close(4009)}
    clearTimeout(p.autoTimer);
    clearTimeout(p.expiry);
    p.ws=ws;
    ws.player=p;
    p.offline=0;
    p.proxy=false;
    p.transferred=false;
    p.relinquished=false;
    const g=this.game;
    if(!g)return this.lobby();
    if(g.phase==="出牌"&&g.turn===p.i)g.deadline=Math.max(g.deadline,Date.now()+10000);
    this.schedule();
  }
  clear(p){
    clearTimeout(p.autoTimer);
    clearTimeout(p.expiry);
    tickets.delete(p.token);
    if(p.ws)p.ws.player=null;
    this.players[p.i]=null;
  }
  close(){
    clearTimeout(this.timer);
    rooms.delete(this.code);
    for(const p of this.players)if(p){
      this.clear(p);
      p.ws?.close(4006);
    }
  }
  leave(p,explicit=false){
    if(this.players[p.i]!==p||p.offline)return;
    const ws=p.ws;
    ws.player=null;
    p.ws=null;
    if(!this.game)this.leaveLobby(p,explicit);
    else if(this.game.over&&explicit){
      if(p.i===this.host)this.close();
      else{
        this.blocked=true;
        tickets.delete(p.token);
        p.gone=true;
        p.ready=false;
        this.publish();
      }
    }else{
      p.offline=Date.now();
      p.proxy=explicit;
      p.ready=false;
      p.autoTimer=setTimeout(()=>{p.proxy=true;this.schedule()},TAKEOVER+1);
      p.expiry=setTimeout(()=>{
        tickets.delete(p.token);
        p.gone=true;
        if(!p.transferred&&p.i!==this.host)this.blocked=true;
        if(this.players.every(x=>!x||x.gone))this.close();
        else this.schedule();
      },RESERVE);
      this.schedule();
    }
    if(explicit)ws.close(1000);
  }
  transfer(now=Date.now()){
    const previous=this.players[this.host];
    if(!this.game?.over||!previous?.offline||now-previous.offline<TAKEOVER)return;
    const next=this.firstOnline();
    if(!next)return;
    previous.transferred=true;
    this.host=next.i;
    next.ready=false;
  }
  reason(){
    if(this.blocked)return "有玩家已退出，请重新开房。";
    if(this.players.some(p=>p?.offline&&!p.transferred))return "等待离线玩家返回。";
    return "";
  }
  publish(only){
    const now=Date.now(),g=this.game;
    const base={host:this.host,revision:this.rev,rematchBlocked:this.reason(),
      names:this.players.map((p,i)=>p?.name??(g?["小猪","小羊","小鹿","小熊"][i]:"")),
      avatars:this.players.map((p,i)=>p?.avatar??i),bots:this.players.map(p=>!p||!!p.gone),
      prepared:this.players.map(p=>!!p?.ready),presence:this.players.map(p=>p?.proxy?"bot":p?.offline?"away":"online"),
      remaining:g?g.deadline-now:0,ttl:Math.max(0,this.expires-now)};
    for(const p of this.players){
      if(!p?.ws||(only!==undefined&&p.i!==only))continue;
      send(p.ws,{type:"state",state:{...base,me:p.i,code:p.i===this.host?this.code:"",
        token:p.token,game:g?view(g,p.i):null}});
    }
  }
  bot(i){return !this.players[i]||this.players[i].proxy}
  schedule(){
    clearTimeout(this.timer);
    const g=this.game;
    if(!g)return;
    this.transfer();
    if(["天","地","卖"].includes(g.phase)){
      for(const i of seats){
        if(g.ready[i])continue;
        if(g.phase==="卖"&&!options(g,i).length)move(g,i,{action:"ready"});
        else if(this.bot(i))botSale(g,i);
        if(g.phase==="出牌")break;
      }
    }
    if(finishQuickSale(g))return this.schedule();
    if(g.phase!=="发牌")this.rev++;
    this.publish();
    if(g.over)return;
    if(g.phase==="出牌"){
      if(this.bot(g.turn)){
        this.timer=setTimeout(()=>{
          move(g,g.turn,{action:"play",card:botCard(g)});
          if(this.players[g.trick.at(-1).seat]?.proxy)g.trick.at(-1).auto=true;
          this.schedule();
        },650);
        return;
      }
      if(this.players[g.turn].offline)return;
    }
    const delay=Math.max(1,nextDeadline(g)-Date.now()+1);
    this.timer=setTimeout(()=>{advance(g);this.schedule()},g.phase==="发牌"?Math.min(delay,150):delay);
  }
  action(p,m){
    const g=this.game,owner=this.host===p.i;
    if(m.type==="profile"){
      const name=typeof m.name==="string"?m.name.trim():"";
      if(!name||name.length>8||!Number.isInteger(m.avatar)||m.avatar<0||m.avatar>=8)return;
      p.name=name;
      p.avatar=m.avatar;
      return this.publish();
    }
    if(m.type==="quit")return this.leave(p,true);
    if(owner&&!g&&m.type==="renew"&&Date.now()>=this.expires){
      this.renew();return this.publish();
    }
    if(owner&&!g&&m.type==="kick"&&Number.isInteger(m.seat)){
      const target=this.players[m.seat];
      if(!target||target===p||m.name!==target.name)return;
      this.clear(target);
      target.ws?.close(4003);
      this.renew();return this.publish();
    }
    if(m.revision!==this.rev)return;
    if(!g||g.over){
      if(owner&&m.type==="start"&&!this.reason()){
        if(!g&&this.players.some(x=>x&&!x.ready))return;
        for(const x of this.players)if(x)x.ready=x.i===this.host;
        this.game=deal();
        return this.schedule();
      }
      if(!owner&&m.action==="ready"&&!this.blocked){
        p.ready=g?true:!p.ready;
        this.publish();
      }
      return;
    }
    if(!["play","ready","sell","pass"].includes(m.action))return;
    if(m.card!==undefined&&typeof m.card!=="string")return;
    if(g.phase==="出牌"&&Date.now()>=g.deadline){
      if(!this.players[g.turn]?.offline){advance(g);this.schedule()}
      return;
    }
    const phase=g.phase;
    if(!move(g,p.i,m))return;
    if(phase!=="出牌"&&phase===g.phase)this.publish(p.i);
    else this.schedule();
  }
}

export function enter(ws,m){
  if(m.version!==2)return ws.close(4010);
  if(m.type==="create"){
    if(rooms.size>=MAX_ROOMS)return ws.close(4005);
    new Table(ws,m);
  }else if(m.type==="join"){
    const t=rooms.get(m.code);
    if(!t||Date.now()>=t.expires)return ws.close(4001);
    t.add(ws,m);
  }else if(m.type==="resume"){
    const p=tickets.get(m.token);
    if(!p)return ws.close(4001);
    p.table.resume(ws,p);
  }else ws.close(4001);
}
