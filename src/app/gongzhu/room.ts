import { advance, botCard, botSale, preparePracticeSale, deal, move, seats, view, type Game, type Move } from "./game";

export type Snapshot = {
  me:number; names:string[]; avatars:number[]; bots:boolean[]; game:Game|null; link:string; expires:number;
  prepared:boolean[]; error?:string;
};
export const icons=["皇冠猪","小羊","闪电","红心","魔方","小猫","桃子","锅铲子"];
const animals=["小猪","小羊","小鹿","小熊"];
export function room(name:string, avatar:number, invite:string, online:boolean, update:(s:Snapshot)=>void) {
  let socket:WebSocket|undefined, stopped=false, connected=false;
  let pulse:ReturnType<typeof setInterval>|undefined, timeout:ReturnType<typeof setTimeout>|undefined;
  let game:Game|null=null, link="", timer:ReturnType<typeof setTimeout>|undefined;
  let expires=0, revision=0, lastReceived=0;
  const connections=new Map<number,number>();
  function post(message:object){
    if(socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify(message));
  }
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
    clearInterval(pulse);
    socket?.close();
  }
  function publish(only?:number) {
    for(const i of seats) {
      if(bots[i] || (only!==undefined&&only!==i)) continue;
      const snap={me:i,names:[...names],avatars:[...avatars],bots:[...bots],prepared:[...prepared],game:game?view(game,i):null,link:i?"":link,expires};
      if(i===0) update(structuredClone(snap));
      else post({type:"state",id:connections.get(i),state:{...snap,revision,remaining:game?game.deadline-Date.now():0}});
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
    if(g.phase!=="发牌") revision++;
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
    const phase=game.phase;
    if(!move(game,i,m,now,!online))return;
    if(phase!=="出牌"&&game.phase===phase) publish(i);
    else schedule();
  }
  function start() {
    if(stopped||invite||(game&&game.phase!=="结算")||seats.some(i=>!bots[i]&&!prepared[i])) return;
    if(online&&!game)post({type:"lock"});
    seats.forEach(i=>{
      if(bots[i]) names[i]=animals[i];
      prepared[i]=i===0;
    });
    revision++;
    game=deal(game&&!game.over?game:undefined);
    schedule();
  }
  function leave(i:number){
    connections.delete(i);
    bots[i]=true;
    prepared[i]=false;
    avatars[i]=i;
    names[i]=game?animals[i]:"";
    if(game) schedule();
    else publish();
  }
  function kick(i:number,expected:string){
    const id=connections.get(i);
    if(game||!id||names[i]!==expected)return;
    post({type:"kick",id});
    link="";
    leave(i);
  }
  type Message =
    | {type:"invitation";code:string;ttl:number}
    | {type:"join";id:number;name:string;avatar:number}
    | {type:"leave";id:number}
    | {type:"move";id:number;move:Move & {revision:number}}
    | {type:"state";state:Snapshot & {remaining:number;revision:number}};
  function receive(m:Message){
    if(stopped) return;
    if(invite){
      if(m.type!=="state")return;
      clearTimeout(timeout);
      const s=m.state;
      lastReceived=s.revision;
      if(s.game)s.game.deadline=Date.now()+s.remaining;
      update(s);
    } else if(m.type==="invitation"){
      clearTimeout(timeout);
      expires=Date.now()+m.ttl*1000;
      link=location.origin+location.pathname+"#"+m.code;
      publish();
    } else if(m.type==="join"){
      const i=bots.indexOf(true);
      if(game||i<0)return post({type:"reject",id:m.id});
      avatars[i]=Number.isInteger(m.avatar)&&m.avatar>=0&&m.avatar<icons.length?m.avatar:i;
      names[i]=(typeof m.name==="string"?m.name.trim().slice(0,8):"")||animals[i];
      connections.set(i,m.id);
      bots[i]=false;
      publish();
    } else if(m.type==="leave"||m.type==="move"){
      const i=seats.find(seat=>connections.get(seat)===m.id);
      if(i===undefined)return;
      if(m.type==="leave")leave(i);
      else if(m.move.revision===revision)act(i,m.move);
    }
  }
  function connect(){
    if(invite&&!/^[A-HJ-NP-Z2-9]{8}$/.test(invite))return fail("邀请链接格式已更新，请房主刷新页面后重新开房。");
    const endpoint=process.env.NEXT_PUBLIC_GONGZHU_RELAY ||
      (location.protocol==="https:"?"wss://"+location.host+"/gongzhu":"ws://127.0.0.1:8765/gongzhu");
    const ws=socket=new WebSocket(endpoint);
    timeout=setTimeout(()=>fail(connected&&invite?"等待房主确认超时，请确认房主页面仍在前台。":"连接牌桌服务超时，请检查网络后重试。"),18000);
    ws.onopen=()=>{
      if(stopped)return;
      connected=true;
      post(invite?{type:"join",code:invite,name,avatar}:{type:"create"});
      pulse=setInterval(()=>{if(ws.readyState===WebSocket.OPEN)ws.send("pulse");},4000);
    };
    ws.onmessage=e=>receive(JSON.parse(e.data));
    ws.onclose=e=>{
      const errors:Record<number,string>={
        4001:"邀请已失效，请向房主索取新链接。",
        4002:"这桌已经坐满了。",
        4003:"房主已将你移出牌桌。",
        4004:"这桌已经开局了。",
        4005:"当前 5 桌已满，请稍后再开房，或先玩单人练习。",
        4006:"房主已离桌，房间已结束。",
        4008:"操作过于频繁，请稍后再试。"
      };
      fail(errors[e.code]||(connected?"联机连接中断，请重新进入大厅。":"无法连接牌桌服务，请检查网络后重试。"));
    };
  }
  if(online){
    try{connect();}catch{fail("无法启动联机，请检查牌桌服务地址。");}
  }else start();
  return {stop,start,kick,refresh(){if(!invite&&link&&!game)post({type:"renew"});},send(m:Move){if(invite)post({...m,revision:lastReceived});else act(0,m);}};
}
