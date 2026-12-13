import type { DataConnection, Peer } from "peerjs";
import { advance, botCard, botSale, choosePracticeSale, preparePracticeSale, deal, move, seats, view, type Game, type Move } from "./game";

export type Snapshot = {
  me:number; names:string[]; avatars:number[]; bots:boolean[]; game:Game|null; link:string; expires:number;
  prepared:boolean[]; error?:string;
};
export const icons=["皇冠猪","小羊","闪电","红心","魔方","小猫","桃子","锅铲子"];
const animals=["小猪","小羊","小鹿","小熊"];
export function room(name:string, avatar:number, invite:string, online:boolean, update:(s:Snapshot)=>void) {
  let peer:Peer|undefined, host:DataConnection|undefined, stopped=false;
  let game:Game|null=null, link="", timer:ReturnType<typeof setTimeout>|undefined;
  let code="", expires=0, revision=0, lastReceived=0;
  const watches=new Set<ReturnType<typeof setInterval>>();
  // Closing a mobile tab can leave a WebRTC channel apparently open.
  function watch(conn:DataConnection,onLost:()=>void){
    let seen=Date.now();
    conn.on("data",()=>{seen=Date.now();});
    function clear(){clearInterval(check);watches.delete(check);}
    const check=setInterval(()=>{
      if(!conn.open||Date.now()-seen>15000){
        clear();
        onLost();
        conn.close();
      } else conn.send("pulse");
    },3000);
    watches.add(check);
    conn.on("close",clear);
  }
  const connections=new Map<number,DataConnection>();
  const names=[name||animals[0],"","",""];
  const avatars=[avatar,1,2,3];
  const bots=[false,true,true,true];
  const prepared=[true,false,false,false];
  function fail(error:string){
    if(stopped)return;
    update({me:0,names:[],avatars:[],bots:[],prepared:[],game:null,link:"",expires:0,error});
    stop();
  }
  function stop(){
    stopped=true;
    clearTimeout(timer);
    clearTimeout(timeout);
    watches.forEach(clearInterval);
    peer?.destroy();
  }
  const timeout=setTimeout(()=>fail("连接超时，请检查网络或重新开房。"),18000);
  function publish(only?:number) {
    for(const i of seats) {
      if(bots[i] || (only!==undefined&&only!==i)) continue;
      const snap={me:i,names:[...names],avatars:[...avatars],bots:[...bots],prepared:[...prepared],game:game?view(game,i):null,link:i?"":link,expires};
      if(i===0) update(structuredClone(snap));
      else connections.get(i)?.send({...snap,revision,remaining:game?game.deadline-Date.now():0});
    }
  }
  function schedule() {
    clearTimeout(timer);
    const g=game;
    if(!g || stopped) return;
    if(["天","地","卖"].includes(g.phase)) {
      if(!online) preparePracticeSale(g);
      else for(const i of seats) if(bots[i]&&!g.ready[i]) botSale(g,i);
    }
    // Stamp each turn so a late packet cannot play into the next trick.
    if(g.phase==="出牌") revision++;
    publish();
    if(g.phase==="结算") return;
    if(g.phase==="出牌"&&bots[g.turn]) {
      timer=setTimeout(()=>{
        move(g,g.turn,{action:"play",card:botCard(g)});
        schedule();
      },650);
    } else {
      const delay=Math.max(1,g.deadline-Date.now()+1);
      timer=setTimeout(()=>{advance(g);schedule()},g.phase==="发牌"?Math.min(150,delay):delay);
    }
  }
  function act(i:number,m:Move) {
    if(stopped || !m) return;
    if(!game||game.phase==="结算"){
      if(i && m.action==="ready"){prepared[i]=!prepared[i];publish();}
      return;
    }
    // The host resolves a deadline before accepting a delayed human click.
    const now=Date.now();
    if(game.phase==="出牌"&&now>=game.deadline){
      advance(game,now);
      schedule();
      return;
    }
    if(!online&&(game.phase==="天"||game.phase==="地")){
      if(choosePracticeSale(game,m,now)) schedule();
      return;
    }
    if(!move(game,i,m,now))return;
    if(m.action==="sell" || (m.action==="ready"&&game.phase==="卖")) publish(i);
    else schedule();
  }
  function start() {
    if(stopped||invite||(game&&game.phase!=="结算")||seats.some(i=>!bots[i]&&!prepared[i])) return;
    seats.forEach(i=>{
      if(bots[i]) names[i]=animals[i];
      prepared[i]=i===0;
    });
    revision++;
    game=deal(game&&!game.over?game:undefined);
    schedule();
  }
  function renew(){
    code=crypto.randomUUID();
    expires=Date.now()+5*60*60*1000;
    link=location.origin+location.pathname+"#"+peer!.id+"."+code;
  }
  function refuse(conn:DataConnection,error:string){
    conn.send({error});
    setTimeout(()=>conn.close(),600);
  }
  function kick(i:number,expected:string){
    const conn=connections.get(i);
    if(game||!conn||names[i]!==expected)return;
    connections.delete(i);
    prepared[i]=false;
    names[i]="";
    avatars[i]=i;
    bots[i]=true;
    renew();
    refuse(conn,"房主已将你移出牌桌。");
    publish();
  }
  function accept(conn:DataConnection) {
    conn.on("open",()=>{
      if(!code||Date.now()>=expires||conn.metadata?.code!==code) return refuse(conn,"邀请已失效，请向房主索取新链接。");
      const i=bots.indexOf(true);
      if(game||i<0) return refuse(conn,game?"这桌已经开局了。":"这桌已经坐满了。");
      const nick=conn.metadata?.name;
      const icon=conn.metadata?.avatar;
      avatars[i]=Number.isInteger(icon)&&icon>=0&&icon<icons.length?icon:i;
      names[i]=(typeof nick==="string"?nick.trim().slice(0,8):"")||animals[i];
      connections.set(i,conn);
      bots[i]=false;
      conn.on("data",data=>{
        const m=data as Move & {revision:number};
        if(connections.get(i)===conn && m?.revision===revision) act(i,m);
      });
      function leave(){
        if(stopped||connections.get(i)!==conn) return;
        connections.delete(i);
        bots[i]=true;
        prepared[i]=false;
        avatars[i]=i;
        names[i]=game?animals[i]:"";
        if(game) schedule();
        else publish();
      }
      watch(conn,leave);
      conn.on("close",leave);
      conn.on("error",leave);
      publish();
    });
  }
  async function connect(){
    const {Peer}=await import("peerjs");
    if(stopped)return;
    const p=peer=new Peer();
    p.on("error",e=>{
      if(e.type==="peer-unavailable") fail("找不到房间，请确认房主仍在线。");
      else if(!link&&!host?.open) fail("联机服务连接失败，请换个网络再试。");
    });
    if(!invite) p.on("connection",accept);
    p.on("open",()=>{
      if(!invite) {
        clearTimeout(timeout);
        if(!link) renew();
        publish();
        return;
      }
      if(host)return;
      const [id,key]=invite.split(".");
      host=p.connect(id,{reliable:true,metadata:{name,avatar,code:key}});
      const channel=host;
      channel.on("open",()=>watch(channel,()=>fail("与房主的连接已断开。")));
      host.on("data",data=>{
        if(data==="pulse")return;
        clearTimeout(timeout);
        const s=data as Snapshot & {remaining:number;revision:number};
        if(s.error) return fail(s.error);
        lastReceived=s.revision;
        if(s.game) s.game.deadline=Date.now()+s.remaining;
        update(s);
      });
      host.on("close",()=>fail("与房主的连接已断开。"));
      host.on("error",()=>fail("与房主的连接出现问题。"));
    });
  }
  if(online) connect().catch(()=>fail("无法启动联机，请使用支持 WebRTC 的浏览器。"));
  else { clearTimeout(timeout);start(); }
  return {stop,start,kick,refresh(){if(!invite&&link&&!game){renew();publish();}},send(m:Move){if(invite)host?.send({...m,revision:lastReceived});else act(0,m);}};
}
