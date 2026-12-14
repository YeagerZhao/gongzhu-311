import { type Loadout, botKit, enchantedDeal, prepareSkills, advance, nextDeadline, botCard, deal, move, preparePracticeSale, view, type Game, type Move } from "./game";

export type Line={id:number;round:number;member?:number;from:number;name:string;avatar:number;text:string};
export type Reaction={from:number;to:number;item:number};
type Packet={line?:Line;lines?:Line[];effect?:Reaction;mute?:number;wait?:number};
type SocialAction={type:"chat";text:string}|{type:"effect";to:number;item:number};
function socialFeed(post:(m:SocialAction)=>void){
  let state={lines:[] as Line[],mute:0,wait:0};
  let listener:((packet:Packet)=>void)|undefined;
  return {
    post,
    current:()=>state,
    listen(fn:(packet:Packet)=>void){listener=fn;return ()=>{listener=undefined}},
    receive(msg:Packet){
      const {lines,line,mute,wait}=msg;
      state={
        lines:lines??(line?[...state.lines,line].slice(-300):state.lines),
        mute:mute===undefined?state.mute:Date.now()+mute,
        wait:wait===undefined?state.wait:Date.now()+wait
      };
      listener?.(msg);
    }
  };
}
export type SocialFeed=ReturnType<typeof socialFeed>;
export type SavedSeat={token:string; invite:string; name:string; saved:number};
const prefix="gongzhu.seat.";
export function savedSeats(invite:string){
  const list:SavedSeat[]=[];
  try{
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
      const seat=JSON.parse(localStorage.getItem(key)??"null") as SavedSeat|null;
      if(!seat?.token||key!==prefix+seat.token||Date.now()-seat.saved>630000){
        localStorage.removeItem(key);
      }else if(!invite||invite===seat.invite)list.push(seat);
    }
  }catch{/* Private browsing may block persistent storage. */}
  return list.sort((a,b)=>b.saved-a.saved);
}
export type Snapshot = {
  advanced?:boolean;loadout?:Loadout;flames?:boolean[];
  match?:number; me:number; host:number; names:string[]; avatars:number[]; bots:boolean[]; game:Game|null; link:string; expires:number;
  prepared:boolean[]; error?:string; acting?:boolean; expired?:boolean; members?:(number|null)[]; offered?:number; requests?:number[]; waiting?:number;
  queue?:{id:number;name:string;request?:number;approved?:number}[]; available?:number[]; totals?:number[];
  presence?:("online"|"away"|"bot")[];
};
export const icons=["皇冠猪","小羊","闪电","红心","魔方","小猫","桃子","锅铲子"];
const animals=["小猪","小羊","小鹿","小熊"];


type Update=(s:Snapshot)=>void;
function practice(name:string,avatar:number,update:Update,kit?:Loadout){
  const fresh=()=>kit?enchantedDeal([kit,botKit(1),botKit(2),botKit(3)]):deal();
  let g=fresh(),stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
  let match=1,lineId=0,throws:number[]=[];
  const feed=socialFeed(m=>{
    if(stopped||g.over)return;
    if(m.type==="chat"){
      const text=m.text.trim();
      if(text&&Array.from(text).length<=300){
        feed.receive({line:{id:++lineId,round:g.round,from:0,name:name||animals[0],avatar,text}});
      }
      return;
    }
    if(g.phase==="结算")return;
    const now=Date.now();
    throws=throws.filter(t=>now-t<5000);
    if(throws.length>=8)return;
    throws.push(now);
    feed.receive({effect:{from:0,to:m.to,item:m.item},wait:throws.length===8?throws[0]+5000-now:0});
  });
  function publish(){
    update(structuredClone({match,me:0,host:0,names:[name||animals[0],...animals.slice(1)],avatars:[avatar,1,2,3],
      bots:[false,true,true,true],prepared:[true,false,false,false],game:view(g,0),link:"",expires:0}));
  }
  function schedule(){
    clearTimeout(timer);
    if(stopped)return;
    preparePracticeSale(g);
    prepareSkills(g,i=>i!==0);
    publish();
    if(g.over)return;
    if(g.phase==="出牌"&&g.turn!==0){
      timer=setTimeout(()=>{move(g,g.turn,{action:"play",card:botCard(g)});schedule()},650);
    }else{
      const delay=Math.max(1,nextDeadline(g)-Date.now()+1);
      timer=setTimeout(()=>{advance(g);schedule()},g.phase==="发牌"?Math.min(150,delay):delay);
    }
  }
  function stop(){stopped=true;clearTimeout(timer)}
  schedule();
  return {feed,stop,quit:stop,manage(){},
    profile(nextName:string,nextAvatar:number){
      name=nextName;avatar=nextAvatar;publish();
    },
    start(){
      if(!g.over||stopped)return;
      match++;throws=[];feed.receive({lines:[],wait:0});
      g=fresh();schedule();
    },
    send(m:Move){
    if(stopped||g.over)return;
    if(g.phase==="出牌"&&Date.now()>=g.deadline){advance(g);schedule();return}
    if(move(g,0,m))schedule();
  }};
}

export function room(name:string,avatar:number,invite:string,online:boolean,update:Update,saved?:SavedSeat,advanced=false,loadout?:Loadout){
  if(!online)return practice(name,avatar,update,advanced?loadout:undefined);
  let socket:WebSocket|undefined, stopped=false, revision=0;
  let seat=saved,last:Snapshot|undefined;
  let pulse:ReturnType<typeof setInterval>|undefined, timeout:ReturnType<typeof setTimeout>|undefined;
  const feed=socialFeed(message=>post({...message,match:last?.match}));
  function persist(){
    if(!seat)return;
    seat.saved=Date.now();
    try{localStorage.setItem(prefix+seat.token,JSON.stringify(seat))}catch{/* Keep the live connection. */}
  }
  function forget(){
    if(!seat)return;
    try{localStorage.removeItem(prefix+seat.token)}catch{/* Storage unavailable. */}
    seat=undefined;
  }
  function post(message:object){
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({...message,revision}));
  }
  function stop(){
    stopped=true;
    clearTimeout(timeout);
    clearInterval(pulse);
    socket?.close();
  }
  function quit(){
    if(!stopped){
      post({type:"quit"});
      if(!last?.game||last.game.over)forget();
      stop();
    }
  }
  function fail(error:string){
    if(stopped)return;
    stop();
    update({me:0,host:0,names:[],avatars:[],bots:[],prepared:[],game:null,link:"",expires:0,error});
  }
  function connect(){
    if(invite&&!/^[A-HJ-NP-Z2-9]{8}$/.test(invite))return fail("邀请链接无效，请向房主索取新链接。");
    const endpoint=process.env.NEXT_PUBLIC_GONGZHU_RELAY||
      (location.protocol==="https:"?"wss://"+location.host+"/gongzhu":"ws://127.0.0.1:8765/gongzhu");
    const ws=socket=new WebSocket(endpoint);
    timeout=setTimeout(()=>fail("连接超时，请检查网络。"),18000);
    ws.onopen=()=>{
      if(stopped)return;
      post(saved?{type:"resume",version:2,token:saved.token}:{type:invite?"join":"create",version:2,code:invite,name,avatar,advanced,loadout});
      pulse=setInterval(()=>{
        if(ws.readyState===WebSocket.OPEN){
          ws.send("pulse");
          persist();
        }
      },4000);
    };
    ws.onmessage=e=>{
      if(stopped)return;
      const msg=JSON.parse(e.data);
      if(msg.type==="social"){feed.receive(msg);return}
      if(msg.type!=="state")return;
      clearTimeout(timeout);
      const {token,revision:stamp,code,remaining,ttl,social,...s}=msg.state;
      if(social)feed.receive(social);
      revision=stamp;
      s.link=code?location.origin+location.pathname+"#"+code:"";
      s.expires=Date.now()+ttl;
      if(s.game)s.game.deadline=Date.now()+remaining;
      if(token){
        seat={token,invite:code||invite,name:s.names[s.me],saved:Date.now()};
        persist();
      }
      last=s;
      update(s);
    };
    ws.onclose=e=>{
      if(stopped)return;
      if([4001,4003,4006,4011].includes(e.code))forget();
      if(last?.game?.over&&[4006,4011].includes(e.code)){
        stop();
        update({...last,expired:true});
        return;
      }
      const errors:Record<number,string>={
        4001:saved?"座位已失效。":"邀请已失效，请联系房主。",
        4002:"座位和候补都已满。",
        4003:"房主已将你移出牌桌。",
        4004:"已开局，只有原玩家能返回。",
        4005:"当前 5 桌已满，请稍后再开房。",
        4006:"房间已解散。",
        4011:"房间已到期，请重新开房。",
        4008:"操作过于频繁，请稍后再试。",
        4009:"已在其他页面返回牌桌。",
        4010:"请刷新页面后重试。"
      };
      fail(errors[e.code]||(seat?"连接已断开，请返回牌桌。":"无法连接牌桌，请检查网络。"));
    };
  }
  try{connect()}catch{fail("无法启动联机，请检查网络。")}
  return {feed,stop,quit,start(){post({type:"start"})},manage(type:"mode"|"loadout"|"changeSeat"|"swapReply"|"apply"|"review"|"renew"|"dissolve"|"transfer"|"kick"|"returnLobby",data?:{advanced?:boolean;loadout?:Loadout;seat?:number;name?:string;id?:number;allow?:boolean}){post({type,...data})},
    profile(name:string,avatar:number){post({type:"profile",name,avatar})},
    send(m:Move){post(m)}};
}
