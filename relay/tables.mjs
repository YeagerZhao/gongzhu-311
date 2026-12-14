import { randomInt, randomBytes } from "node:crypto";
import { botKit, enchantedDeal, prepareSkills, starter, validLoadout, advance, finishQuickSale, nextDeadline, botCard, botSale, deal, move, options, seats, view } from "../src/app/gongzhu/game.ts";

const letters="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_ROOMS=5, TAKEOVER=30000, HOST_HANDOVER=120000, RESERVE=600000, TTL=5*3600000;
export const rooms=new Map(), tickets=new Map();

export function send(ws,data){
  if(ws?.readyState===1){
    if(ws.bufferedAmount>524288)ws.terminate();
    else ws.send(JSON.stringify(data));
  }
}

const animals=["小猪","小羊","小鹿","小熊"];
export class Table {
  constructor(ws,hello){
    this.players=seats.map(()=>null);
    this.host=-1;
    this.sequence=0;
    this.rev=0;
    this.game=null;
    this.queue=[];
    this.lines=[];
    this.advanced=hello.advanced===true;
    this.match=0;
    this.lineId=0;
    this.expires=Date.now()+TTL;
    this.timeout=setTimeout(()=>{
      if(!this.game)this.close(4011);
      else if(this.game.phase==="结算")this.schedule();
      else this.publish();
    },TTL);
    this.renew();
    this.add(ws,hello);
  }
  renew(){
    let code;
    do{code=Array.from({length:8},()=>letters[randomInt(letters.length)]).join("")}while(rooms.has(code));
    rooms.delete(this.code);
    this.code=code;
    rooms.set(code,this);
  }
  add(ws,hello){
    if(Date.now()>=this.expires)return ws.close(4001);
    const i=this.game?-1:this.players.indexOf(null);
    if(i<0&&this.queue.length>=2)return ws.close(4002);
    const name=typeof hello.name==="string"?hello.name.trim().slice(0,8):"";
    const avatar=Number.isInteger(hello.avatar)&&hello.avatar>=0&&hello.avatar<8?hello.avatar:Math.max(0,i);
    const p={table:this,ws,i,name:name||animals[i]||"好友",avatar,
      token:randomBytes(24).toString("base64url"),order:this.sequence++,ready:false};
    const kit=hello.loadout;
    p.loadout=kit&&validLoadout(kit)?{items:[...kit.items],overload:kit.overload}:starter();
    ws.player=p;
    if(i<0)this.queue.push(p);
    else this.seat(p,i);
    this.refresh();
  }
  seat(p,i){
    this.queue=this.queue.filter(q=>q!==p);
    p.i=i;
    p.sync=true;
    p.since=this.lineId;
    p.ready=false;
    this.players[i]=p;
    tickets.set(p.token,p);
  }
  clock(){
    if(this.queue.length||this.players.some(p=>p?.ws)){
      clearTimeout(this.empty);
      this.empty=null;
    }else this.empty??=setTimeout(()=>this.close(),RESERVE);
  }
  assign(p){
    const old=this.players[this.host];
    if(old&&old!==p)old.ready=false;
    this.host=p?.i??-1;
    if(p)p.ready=true;
  }
  refresh(){
    this.clock();
    if(!this.game){
      for(const p of [...this.queue]){
        const i=this.players.indexOf(null);
        if(i<0)break;
        this.seat(p,i);
      }
      const old=this.players[this.host];
      const first=this.players.filter(p=>p?.ws).sort((a,b)=>a.order-b.order)[0];
      if(this.original?.ws){
        this.assign(this.original);
        this.original=null;
      }else if(!old||old.relinquished){
        this.assign(first);
      }else if(!old.ws&&first&&(this.original||Date.now()-old.offline>=HOST_HANDOVER)){
        this.original??=old;
        this.assign(first);
      }
    }
    this.publish();
  }
  resume(ws,p){
    if(p.offline&&Date.now()-p.offline>=RESERVE)return ws.close(4001);
    if(p.ws){p.ws.player=null;p.ws.close(4009)}
    clearTimeout(p.autoTimer);
    clearTimeout(p.hostTimer);
    clearTimeout(p.expiry);
    p.ws=ws;
    ws.player=p;
    p.sync=true;
    p.offline=0;
    p.proxy=false;
    const g=this.game;
    if(!g)return this.refresh();
    if(this.original===p){this.assign(p);this.original=null}
    this.clock();
    if(g.phase==="出牌"&&g.turn===p.i)g.deadline=Math.max(g.deadline,Date.now()+10000);
    this.schedule();
  }
  cancelSwap(p){
    for(const x of this.players)if(x&&(x===p||x.offer===p.order))delete x.offer;
  }
  changeSeat(p,m){
    if(!seats.includes(m.seat)||m.seat===p.i)return;
    const target=this.players[m.seat];
    if((target?.order??-1)!==m.id||target&&(!target.ws||target.result))return;
    if(m.type==="swapReply"){
      if(!target||target.offer!==p.order)return;
      delete target.offer;
      if(m.allow!==true)return this.publish();
    }else if(target){
      if(p.offer===target.order)delete p.offer;
      else p.offer=target.order;
      return this.publish();
    }
    this.cancelSwap(p);
    if(target)this.cancelSwap(target);
    const from=p.i;
    this.players[from]=target;
    this.players[m.seat]=p;
    if(target)target.i=from;
    p.i=m.seat;
    if(this.host===from)this.host=p.i;
    else if(this.host===p.i)this.host=from;
    this.publish();
  }
  clear(p){
    this.cancelSwap(p);
    clearTimeout(p.autoTimer);
    clearTimeout(p.hostTimer);
    clearTimeout(p.expiry);
    tickets.delete(p.token);
    if(p.ws)p.ws.player=null;
    if(this.original===p)this.original=null;
    if(this.host===p.i)this.host=-1;
    this.players[p.i]=null;
  }
  close(code=4006){
    clearTimeout(this.timer);
    clearTimeout(this.empty);
    clearTimeout(this.timeout);
    rooms.delete(this.code);
    for(const p of this.players)if(p){
      this.clear(p);
      p.ws?.close(code);
    }
    for(const q of this.queue){q.ws.player=null;q.ws.close(code)}
    this.queue=[];
  }
  leave(p,explicit=false){
    if(!p.ws)return;
    const ws=p.ws;
    ws.player=null;
    p.ws=null;
    if(explicit)ws.close(1000);
    if(p.i<0){
      this.queue=this.queue.filter(q=>q!==p);
      return this.refresh();
    }
    this.cancelSwap(p);
    if(!this.game&&explicit){
      this.clear(p);
      return this.refresh();
    }
    p.offline=Date.now();
    p.proxy=explicit;
    p.relinquished=explicit&&p.i===this.host;
    if(this.game&&!explicit)p.autoTimer=setTimeout(()=>{
      if(this.game){p.proxy=true;this.schedule()}
    },TAKEOVER);
    // A match may finish between bot takeover and the lobby handover deadline.
    if(p.i===this.host&&!explicit)p.hostTimer=setTimeout(()=>{
      if(!this.game)this.refresh();
    },HOST_HANDOVER);
    p.expiry=setTimeout(()=>{
      this.clear(p);
      if(this.game)this.schedule();
      else this.refresh();
    },RESERVE);
    if(this.game){this.clock();this.schedule()}
    else this.refresh();
  }
  finish(){
    const g=this.game;
    for(const p of this.players)if(p){
      p.result={game:view(g,p.i),names:this.names(),avatars:this.avatars()};
      p.ready=p.i===this.host;
      p.proxy=false;
    }
    this.previousLines=this.lines;
    this.lines=[];
    this.game=null;
    this.rev++;
    for(const q of this.queue){delete q.request;delete q.approved}
    this.refresh();
    if(Date.now()>=this.expires)this.close(4011);
  }
  names(){return this.players.map((p,i)=>p?.name??(this.game?animals[i]:""))}
  avatars(){return this.players.map((p,i)=>p?.avatar??i)}
  vacant(i){
    return !!this.game&&seats.includes(i)&&!this.players[i]&&!this.queue.some(q=>q.approved===i);
  }
  // The waiting room starts the next conversation. Keep final score viewers separate.
  channel(p){return this.game||p.result?this.match:-this.match}
  social(p,m){
    if(p.result||m.match!==this.channel(p)||this.players[p.i]!==p||!p.ws)return;
    const now=Date.now();
    const tell=data=>send(p.ws,{type:"social",...data});
    const broadcast=data=>{
      for(const x of this.players)if(x?.ws&&!x.result)send(x.ws,{type:"social",...data});
    };
    if(m.type==="chat"){
      if(typeof m.text!=="string")return;
      const text=m.text.trim().replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ");
      if(!text.trim()||Array.from(text).length>300)return;
      if(p.muted>now)return tell({mute:p.muted-now});
      p.recent=(p.recent??[]).filter(x=>now-x.at<10000);
      if(p.recent.filter(x=>now-x.at<5000).length>=8||p.recent.filter(x=>x.text===text).length>=4){
        p.muted=now+60000;
        return tell({mute:60000});
      }
      p.recent.push({text,at:now});
      const line={id:++this.lineId,round:this.game?.round??0,member:p.order,from:p.i,name:p.name,avatar:p.avatar,text};
      this.lines.push(line);
      if(this.lines.length>300)this.lines.shift();
      return broadcast({line});
    }
    const {to,item}=m;
    if((!this.game&&(!this.players[to]?.ws||this.players[to].result))||!seats.includes(to)||!Number.isInteger(item)||item<0||item>=(to===p.i?8:4)||this.game?.phase==="结算")return;
    p.fx=(p.fx??[]).filter(t=>now-t<5000);
    if(p.fx.length===8)return tell({wait:p.fx[0]+5000-now});
    p.fx.push(now);
    broadcast({effect:{from:p.i,to,item}});
    if(p.fx.length===8)tell({wait:p.fx[0]+5000-now});
  }
  socialInfo(p){
    if(!p.sync)return;
    p.sync=false;
    const now=Date.now();
    const history=p.result?this.previousLines:this.lines;
    return {lines:history.filter(line=>line.id>p.since),mute:Math.max(0,(p.muted??0)-now),
      wait:p.fx?.length===8?Math.max(0,p.fx[0]+5000-now):0};
  }
  publish(only){
    const now=Date.now(),g=this.game;
    const base={advanced:this.advanced,flames:this.players.map(p=>this.advanced&&!!p?.loadout.overload),host:this.host,revision:this.rev,acting:!!this.original,
      names:this.names(),avatars:this.avatars(),bots:this.players.map(p=>!p),
      members:this.players.map(p=>p?.order),prepared:this.players.map(p=>!!p?.ready&&!p.result),presence:this.players.map(p=>p?.proxy?"bot":p?.offline?"away":"online"),
      remaining:g?g.deadline-now:0,ttl:Math.max(0,this.expires-now),code:this.code,
      queue:this.queue.map(q=>({id:q.order,name:q.name,request:q.request,approved:q.approved})),
      available:seats.filter(i=>this.vacant(i)),totals:g?.totals,expired:now>=this.expires};
    for(const p of this.players){
      if(!p?.ws||(only!==undefined&&p.i!==only))continue;
      send(p.ws,{type:"state",state:{...base,me:p.i,token:p.token,
        loadout:p.loadout,match:this.channel(p),social:this.socialInfo(p),offered:p.offer,requests:this.players.filter(x=>x?.offer===p.order).map(x=>x.i),
        game:g?view(g,p.i):null,...p.result}});
    }
    if(only===undefined)for(const q of this.queue){
      send(q.ws,{type:"state",state:{...base,me:-1,waiting:q.order,game:null}});
    }
  }
  bot(i){return !this.players[i]||this.players[i].proxy}
  schedule(){
    clearTimeout(this.timer);
    const g=this.game;
    if(!g)return;
    if(g.phase==="续局"&&Date.now()>=this.expires){g.phase="结算";g.over=true}
    if(g.phase==="结算"&&Date.now()>=this.expires)g.over=true;
    if(g.over)return this.finish();
    if(["天","地","卖"].includes(g.phase)){
      for(const i of seats){
        if(g.ready[i])continue;
        if(g.phase==="卖"&&!options(g,i).length)move(g,i,{action:"ready"});
        else if(this.bot(i))botSale(g,i);
        if(!["天","地","卖"].includes(g.phase))break;
      }
    }
    if(finishQuickSale(g))return this.schedule();
    prepareSkills(g,i=>this.bot(i));
    if(g.over)return this.finish();
    if(g.phase!=="发牌")this.rev++;
    this.publish();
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
    this.timer=setTimeout(()=>{
      if(g.phase==="结算"){
        if(Date.now()>=this.expires)return this.schedule();
        for(const q of [...this.queue])if(q.approved!==undefined&&!this.players[q.approved])this.seat(q,q.approved);
      }
      advance(g);
      this.schedule();
    },g.phase==="发牌"?Math.min(delay,150):delay);
  }
  action(p,m){
    const g=this.game,owner=p.i>=0&&this.host===p.i;
    if(m.type==="quit")return this.leave(p,true);
    if(p.i<0){
      if(m.type==="apply"&&Date.now()<this.expires&&p.approved===undefined&&this.vacant(m.seat)){
        p.request=m.seat;
        this.publish();
      }
      return;
    }
    if(p.result){
      if(m.type==="returnLobby"){
        delete p.result;
        p.sync=true;
        p.since=this.lineId;
        this.refresh();
      }
      return;
    }
    if(m.type==="chat"||m.type==="effect")return this.social(p,m);
    if(m.type==="profile"){
      const name=typeof m.name==="string"?m.name.trim():"";
      if(!name||name.length>8||!Number.isInteger(m.avatar)||m.avatar<0||m.avatar>=8)return;
      p.name=name;
      p.avatar=m.avatar;
      return this.publish();
    }
    if(owner&&g&&m.type==="review"&&Date.now()<this.expires){
      const q=this.queue.find(x=>x.order===m.id);
      if(!q||q.request!==m.seat||!this.vacant(m.seat))return;
      if(m.allow===true){
        q.approved=m.seat;
        for(const other of this.queue)if(other.request===m.seat)delete other.request;
      }else delete q.request;
      return this.publish();
    }
    if(!g){
      if(Date.now()>=this.expires)return;
      if(m.type==="changeSeat"||m.type==="swapReply")return this.changeSeat(p,m);
      if(owner&&!this.original){
        if(m.type==="renew"){this.renew();return this.publish()}
        if(m.type==="dissolve")return this.close();
        if(["kick","transfer"].includes(m.type)&&seats.includes(m.seat)){
          const target=this.players[m.seat];
          if(!target||target===p||m.name!==target.name||m.id!==target.order)return;
          if(m.type==="transfer"){
            if(!target.ws||target.result)return;
            this.assign(target);
          }else{
            this.clear(target);
            target.ws?.close(4003);
          }
          return this.refresh();
        }
      }
      if(m.revision!==this.rev)return;
      if(owner&&m.type==="mode"&&typeof m.advanced==="boolean"&&m.advanced!==this.advanced){
        this.advanced=m.advanced;
        for(const x of this.players)if(x)x.ready=x.i===this.host;
        this.rev++;
        return this.publish();
      }
      if(this.advanced&&m.type==="loadout"&&validLoadout(m.loadout)){
        p.loadout={items:[...m.loadout.items],overload:m.loadout.overload};
        p.ready=owner;
        return this.publish();
      }
      if(owner&&m.type==="start"){
        if(this.players.some(x=>x&&!(this.original&&!x.ws)&&(!x.ws||!x.ready||x.result)))return;
        this.match++;
        this.previousLines=undefined;
        for(const x of this.players)if(x){
          x.sync=true;
          delete x.offer;
          x.ready=x.i===this.host;
          if(!x.ws){x.proxy=true;delete x.result}
        }
        this.rev++;
        this.game=this.advanced?enchantedDeal(seats.map(i=>this.players[i]?.loadout??botKit(i))):deal();
        return this.schedule();
      }
      if(!owner&&m.action==="ready"){p.ready=!p.ready;this.publish()}
      return;
    }
    if(m.revision!==this.rev)return;
    if(!["play","ready","sell","pass","skill"].includes(m.action))return;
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
