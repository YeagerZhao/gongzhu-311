import { useCallback,useState, useEffect, useLayoutEffect, useRef, type ComponentType } from "react";
import type { Snapshot, SocialFeed, Reaction, Line } from "./room";
import { Equipped } from "./Runes";
import { Pig, Gift, moods, props } from "./Stickers";
import "./social.css";

type Options={swap:(i:number)=>void;s:Snapshot;feed:SocialFeed;target:number|null;react:(i:number|null)=>void;edit:()=>void;Seal:ComponentType<{seat:number}>;turnFx:boolean;setTurnFx:(on:boolean)=>void};
type Event=Reaction & {key:number;at:number;until:number;back?:number;quiet?:boolean};
type Point={left:number;top:number};
const face=(i:number)=>document.querySelector<HTMLElement>('.gz .social-face[data-seat="'+i+'"]');
const center=(r:DOMRect)=>({left:r.left+r.width/2,top:r.top+r.height/2});
const clamp=(x:number,max:number)=>Math.max(5,Math.min(x,max-5));
const span=[1500,1500,1300,1200];
function GiftFlight({event:e}:{event:Event}){
  const box=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const a=face(e.from),b=face(e.to),el=box.current;
    if(!a||!b||!el)return;
    const start=center(a.getBoundingClientRect()),end=center(b.getBoundingClientRect());
    const dx=end.left-start.left,dy=end.top-start.top,beer=e.item===1;
    const jitter=((e.key%5)-2)*4;
    const x=beer?start.left+dx*.65:end.left+jitter,y=beer?start.top+dy*.65:end.top;
    const duration=span[e.item],touch=duration*.52;
    const position=(x:number,y:number,angle:number,size:number)=>"translate("+x+"px,"+y+"px) translate(-50%,-50%) rotate("+angle+"deg) scale("+size+")";
    const animations:Animation[]=[];
    const animate=(node:Element,frames:Keyframe[],len:number,delay=0)=>{
      animations.push(node.animate(frames,{duration:len,delay,fill:"both",easing:"linear"}));
    };
    // The flight shows who sent the gift. The in-game effects switch controls it.
    const flight=(from:Point,side:number)=>{
      const tx=x+side*17,ty=y-(e.item===2?18:0);
      const arc=Math.min(92,Math.hypot(dx,dy)*.22);
      const angle=e.item===3?360:e.item===2?-60:0;
      const frames:Keyframe[]=Array.from({length:13},(_,i)=>{
        const t=i/12;
        return {offset:t*.52,opacity:Math.min(1,t*6),transform:position(
          from.left+(tx-from.left)*t,
          Math.max(22,from.top+(ty-from.top)*t-4*t*(1-t)*(arc+jitter)),angle*t,.5+.5*t)};
      });
      if(e.item===2){
        for(const t of [.57,.73,.78])frames.push({offset:t,opacity:1,transform:position(tx,ty+(t===.73?0:12),t===.73?-50:27,1)});
      }else if(e.item!==3)frames.push({offset:.68,opacity:1,transform:position(tx,ty,-side*22,1.16)});
      // Pin the invisible egg at impact. An implicit final frame flies back to (0,0).
      if(e.item===3)frames.push({offset:.55,transform:position(tx,ty,360,.48),opacity:0});
      frames.push({offset:1,transform:position(tx,e.item===3?ty:ty-10,e.item===3?360:0,.48),opacity:0});
      animate(el.children[side===1?1:0],frames,duration);
    };
    flight(start,beer?-1:0);
    if(beer)flight(end,1);
    const burst=el.lastElementChild!;
    if(!e.quiet)animate(burst,[{opacity:0,transform:position(x,y,0,.2)},{opacity:1,offset:.12,transform:position(x,y,0,1)},{opacity:0,transform:position(x,y+(e.item===3?13:-5),0,1.12)}],duration-touch,touch);
    if(e.item>=2){
      const seal=b.querySelector("svg")!;
      const timer=setTimeout(()=>{
        if(!seal.isConnected||seal.getAnimations().some(a=>a.id==="seat-hit"))return;
        const hit=seal.animate([{transform:"none"},{transform:"translateY(3px) scale(1.12,.78)"},{transform:"translateY(-2px) scale(.94,1.08)"},{transform:"none"}],{duration:e.item===2?250:300,iterations:e.item===2?2:1});
        hit.id="seat-hit";
      },touch+35);
      return ()=>{clearTimeout(timer);animations.forEach(a=>a.cancel())};
    }
    return ()=>animations.forEach(a=>a.cancel());
  },[e]);
  return <div ref={box} className={"flight gift-"+e.item} aria-hidden="true">
    <Gift item={e.item}/>{e.item===1&&<Gift item={1}/>}
    <svg viewBox="0 0 100 100" className="burst">
      {e.item===3?<g fill="#fffae1" stroke="#aa622a" strokeWidth="2">
        <path d="M14 48Q3 27 30 34Q25 12 43 26Q63 3 67 33Q95 24 82 50Q95 64 73 64V82Q67 91 64 73L63 60 48 65V93Q42 99 40 90L37 63Q14 73 14 48"/>
        <circle cx="49" cy="45" r="17" fill="#ffb51a"/>
      </g>:Array.from({length:7},(_,i)=><g key={i} transform={"rotate("+i*51+" 50 50)"}>
        {e.item===0?<path d="M46 5Q58 0 54 18Q42 14 46 5" fill={i%2?"#ff887d":"#ed3248"}/>:e.item===1?<circle cx="50" cy="9" r={3+i%3} fill="#fff1b8"/>:<path d="M50 1 53 7 60 9 54 13 55 20 50 16 44 20 45 13 40 9 47 7Z" fill="#ffda63" stroke="#944322"/>}
      </g>)}
    </svg>
  </div>;
}

// Choose an open edge of the actual seat after the table has laid out.
function Floating({seat,kind,children}:{seat:number;kind:string;children:React.ReactNode}){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current!,button=face(seat),seatBox=button?.closest(".player,.chairs>span,.skill-people button");
    if(!button||!seatBox){el.style.visibility="hidden";return}
    const place=()=>{
      const r=seatBox.getBoundingClientRect(),a=center(button.getBoundingClientRect());
      const pinned=kind.includes("on-face");
      if(pinned)el.style.width=Math.max(30,button.getBoundingClientRect().width)+"px";
      else el.style.removeProperty("width");
      const w=el.offsetWidth,h=el.offsetHeight;
      const x=clamp(a.left-w/2,innerWidth-w),y=clamp(a.top-h/2,innerHeight-h);
      if(pinned){el.style.left=x+"px";el.style.top=y+"px";return}
      const above=[x,r.top-h-6],below=[x,r.bottom+6],left=[r.left-w-7,y],right=[r.right+7,y];
      const locations=seatBox.classList.contains("top")?[left,right,below,above]:
        seatBox.classList.contains("self")?[left,above,right,below]:[above,below,right,left];
      // In short landscape layouts there may only be room diagonally beside a seat.
      locations.push([left[0],above[1]],[right[0],above[1]],[left[0],below[1]],[right[0],below[1]]);
      const avoid=Array.from(document.querySelectorAll(".chairs>span,.skill-step,.skill-people button,.player,.player .sold,.player .collected,.played,.lead-suit,.my-turn,.auction,.stamp,.controls,.hand,.gz header,.chat-dock,.my-pile"))
        .map(n=>n.getBoundingClientRect());
      let best=Infinity;
      for(const [px,py] of locations){
        const lx=clamp(px,innerWidth-w),ty=clamp(py,innerHeight-h);
        const area=avoid.reduce((sum,b)=>sum+Math.max(0,Math.min(lx+w,b.right)-Math.max(lx,b.left))*Math.max(0,Math.min(ty+h,b.bottom)-Math.max(ty,b.top)),0);
        if(area<best){best=area;el.style.left=lx+"px";el.style.top=ty+"px"}
      }
      if(kind==="chat-bubble"){
        const dx=a.left-parseFloat(el.style.left),dy=a.top-parseFloat(el.style.top);
        const side=dy<0?"top":dy>h?"bottom":dx<0?"left":"right";
        el.dataset.tail=side;
        const horizontal=side==="top"||side==="bottom";
        el.style.setProperty("--tip",Math.max(12,Math.min((horizontal?w:h)-12,horizontal?dx:dy))+"px");
      }
    };
    place();
    const ro=new ResizeObserver(place);ro.observe(seatBox);ro.observe(el);
    const field=seatBox.parentElement;if(field)ro.observe(field);
    window.addEventListener("resize",place);
    window.addEventListener("scroll",place,true);
    return ()=>{ro.disconnect();window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true)};
  },[seat,kind]);
  return <div ref={ref} className={"gz-float "+kind}>{children}</div>;
}

function useRemaining(deadline:number){
  const [now,set]=useState(Date.now);
  useEffect(()=>{
    if(deadline<=Date.now())return;
    set(Date.now());
    const timer=setInterval(()=>{set(Date.now());if(Date.now()>=deadline)clearInterval(timer)},120);
    return ()=>clearInterval(timer);
  },[deadline]);
  return Math.max(0,Math.ceil((deadline-Math.max(now,Date.now()))/1000));
}
export function setting(key:string){
  try{return localStorage.getItem("gz."+key)!=="off"}catch{return true}
}
export function Social({s,swap,feed,target,react,edit,Seal,turnFx,setTurnFx}:Options){
  const g=s.game,me=s.me,mine=target===me,settling=g?.phase==="结算";
  const seats=g?"":s.members?.join(",");
  const [open,toggle]=useState(false),[draft,write]=useState("");
  const [data,update]=useState(feed.current);
  const [unread,badge]=useState(0);
  const [bubbles,chat]=useState<(Line & {expires:number})[]>([]);
  const [effects,draw]=useState<Event[]>([]);
  const [showFx,fx]=useState(()=>setting("fx")),[showText,show]=useState(()=>setting("text"));
  useLayoutEffect(()=>{chat([]);draw([]);react(null)},[seats,react]);
  useLayoutEffect(()=>{if(["公布","技能","强制卖","续局"].includes(g?.phase??"")){toggle(false);react(null)}},[g?.phase,react]);
  const panel=useRef<HTMLDivElement>(null),log=useRef<HTMLDivElement>(null),launcher=useRef<HTMLDivElement>(null);
  const drag=useRef<{dx:number;dy:number}|null>(null),position=useRef<Point|null>(null);
  function locate(el:HTMLDivElement,x:number,y:number){
    el.style.left=clamp(x,innerWidth-el.offsetWidth)+"px";
    el.style.top=clamp(y,innerHeight-el.offsetHeight)+"px";
  }
  const input=useRef<HTMLInputElement>(null),seq=useRef(0),stick=useRef(true);
  const mute=useRemaining(data.mute),wait=useRemaining(data.wait);
  const mineLine=(line:Line)=>line.member===undefined?line.from===me:line.member===s.members?.[me];
  const count=Array.from(draft).length;
  function openChat(){badge(0);stick.current=true;react(null);toggle(true)}
  const close=useCallback(()=>{toggle(false);react(null)},[react]);
  function preference(key:"fx"|"turn"|"text",on:boolean){
    try{localStorage.setItem("gz."+key,on?"on":"off")}catch{/* session only */}
    if(key==="turn")setTurnFx(on);
    else if(key==="fx"){fx(on);draw([])}else{show(on);chat([])}
  }
  useEffect(()=>feed.listen(packet=>{
    const {line,effect}=packet;
    update(feed.current());
    if(line&&line.from!==me&&!open)badge(n=>n+1);
    if(line&&showText&&!open&&!settling)chat(prev=>[...prev.filter(x=>x.from!==line.from),{...line,expires:Date.now()+3000}]);
    if(effect&&showFx&&!settling&&!document.hidden){
      const now=Date.now(),self=effect.from===effect.to;
      const event={...effect,key:++seq.current,at:now,until:now+(self?1600:span[effect.item])};
      draw(prev=>{
        if(!self){
          const quiet=prev.some(x=>x.to===effect.to&&x.item===effect.item&&!x.quiet&&x.from!==x.to&&now-x.at<180);
          return [...prev,{...event,quiet}];
        }
        const older=prev.filter(x=>x.from===effect.from&&x.from===x.to);
        const keep=older.slice(innerWidth<380?-1:-2);
        return [...prev.filter(x=>!older.includes(x)),...keep.map(x=>({...x,back:keep.length-keep.indexOf(x),until:Math.min(x.until,now+600)})),event];
      });
    }
  }),[feed,showText,showFx,settling,open,me]);
  useEffect(()=>{
    if(!effects.length)return;
    const timer=setTimeout(()=>draw(prev=>prev.filter(x=>x.until>Date.now())),Math.max(1,Math.min(...effects.map(x=>x.until))-Date.now()+1));
    return ()=>clearTimeout(timer);
  },[effects]);
  useEffect(()=>{
    const timers=bubbles.map(line=>setTimeout(()=>chat(prev=>prev.filter(x=>x.id!==line.id)),Math.max(1,(line.expires??0)-Date.now())));
    return ()=>timers.forEach(clearTimeout);
  },[bubbles]);
  useEffect(()=>{
    if(settling){react(null);draw([]);chat([])}
    if(g?.over)toggle(false);
  },[settling,g?.over,react]);
  useLayoutEffect(()=>{
    const el=launcher.current;
    if(!el)return;
    const place=()=>{
      const r=document.querySelector(".gz .field")?.getBoundingClientRect();
      el.style.left=(r?Math.max(10,r.left+r.width*.027):14)+"px";
      const controls=el.querySelector(".quick-input")?.getClientRects().length?document.querySelector(".gz .controls")?.getBoundingClientRect():null;
      el.style.top=(r?(controls?.bottom??r.bottom)-el.offsetHeight-5:innerHeight-el.offsetHeight-20)+"px";
    };
    place();
    const ro=new ResizeObserver(place);
    ro.observe(document.querySelector(".gz .field")??el);ro.observe(el);
    window.addEventListener("resize",place);window.addEventListener("scroll",place);
    return ()=>{ro.disconnect();window.removeEventListener("resize",place);window.removeEventListener("scroll",place)};
  },[settling,g?.phase]);
  useLayoutEffect(()=>{
    if(!open&&target===null)return;
    const el=panel.current;
    if(!el)return;
    const place=()=>{
      if(open){
        if(matchMedia("(min-width:900px) and (min-height:601px) and (orientation:landscape)").matches){
          const area=document.querySelector(".gz .player.left")?.getBoundingClientRect();
          const hand=document.querySelector(".gz .hand")?.getBoundingClientRect();
          const y=hand?hand.top-18:innerHeight-20;
          const gap=area?y-area.bottom-10:innerHeight-90;
          el.style.bottom="auto";
          el.style.maxHeight=Math.max(204,gap)+"px";
          locate(el,position.current?.left??18,position.current?.top??(y-el.offsetHeight));
          return;
        }
        el.style.removeProperty("left");el.style.removeProperty("top");
        const v=window.visualViewport;
        el.style.bottom=Math.max(0,innerHeight-(v?.height??innerHeight)-(v?.offsetTop??0))+"px";
        el.style.maxHeight=Math.max(152,(v?.height??innerHeight)-16)+"px";
      }else if(target!==null){
        const anchor=face(target)?.getBoundingClientRect();
        if(!anchor){react(null);return}
        const w=el.offsetWidth,h=el.offsetHeight;
        const center=anchor.left+anchor.width/2;
        const beside=!!g?.phase&&target===me&&innerWidth>=960;
        const left=beside?anchor.left-w-115:center-w/2;
        el.style.left=clamp(left,innerWidth-w)+"px";
        el.style.top=clamp(beside?anchor.bottom-h:anchor.top>h+28?anchor.top-h-12:anchor.bottom+12,innerHeight-h)+"px";
      }
    };
    place();
    const dismiss=(e:PointerEvent)=>{
      if(!el.contains(e.target as Node)&&!launcher.current?.contains(e.target as Node))close();
    };
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")close()};
    document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",key);
    window.addEventListener("resize",place);window.visualViewport?.addEventListener("resize",place);
    window.visualViewport?.addEventListener("scroll",place);
    if(open&&window.innerWidth>760)input.current?.focus({preventScroll:true});
    return ()=>{
      document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",key);
      window.removeEventListener("resize",place);window.visualViewport?.removeEventListener("resize",place);
      window.visualViewport?.removeEventListener("scroll",place);
    };
  },[open,target,me,g?.phase,react,close]);
  useLayoutEffect(()=>{
    const el=log.current;
    if(el&&stick.current)el.scrollTop=el.scrollHeight;
  },[open,data.lines]);
  const [secs,tick]=useState(Date.now);
  useEffect(()=>{
    if(!open||g?.phase!=="出牌"||g.turn!==me)return;
    tick(Date.now());const timer=setInterval(()=>tick(Date.now()),250);
    return ()=>clearInterval(timer);
  },[open,g?.phase,g?.turn,me]);
  const composer=(quick:boolean)=><form className={quick?"quick-input":undefined} onSubmit={e=>{
    e.preventDefault();
    if(!draft.trim()||count>300||mute)return;
    feed.post({type:"chat",text:draft});stick.current=true;write("");input.current?.focus({preventScroll:true});
  }}>
    <input ref={input} onFocus={()=>{react(null);badge(0)}} aria-label="聊天内容" autoComplete="off" value={draft} disabled={!!mute}
      placeholder={mute?"禁言中，剩余 "+mute+" 秒":"和牌友聊聊…"}
      onKeyDown={e=>{if(e.key==="Enter"&&e.nativeEvent.isComposing)e.preventDefault()}}
      onChange={e=>write(Array.from(e.target.value).slice(0,300).join(""))}/>
    {quick&&count>250&&<small>{count}/300</small>}
    <button className={quick?"quick-send":"primary"} aria-label="发送" disabled={!draft.trim()||!!mute}>
      {quick?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3 22 12 3 21 6 13 15 12 6 11Z" fill="currentColor"/></svg>:"发送"}
    </button>
  </form>;
  return <>
    <div ref={launcher} className={"chat-dock"+(settling?"":" at-table")}>
    {!open&&!settling&&!!data.lines.length&&<button className="chat-preview" aria-label="展开聊天记录" onClick={openChat}>
      {data.lines.slice(-3).map(line=><span key={line.id}><b>{mineLine(line)?"我":line.name}</b><span>{line.text}</span></span>)}
    </button>}
    <button className="chat-toggle" aria-label="牌桌聊天" aria-expanded={open} onClick={()=>open?close():openChat()}>
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4H27Q30 4 30 9V20Q30 25 25 25H15L7 30V25Q2 25 2 20V9Q2 4 5 4Z" fill="currentColor"/><path d="M9 15h.1m6.9 0h.1m6.9 0h.1" stroke="#103f37" strokeWidth="4" strokeLinecap="round"/></svg>
      <span>聊天</span>{unread>0&&<b>{unread>99?"99+":unread}</b>}
    </button>
    {!open&&!settling&&composer(true)}
    </div>
    {!settling&&<>
      {!open&&showText&&bubbles.map(line=><Floating key={line.id} seat={line.from} kind="chat-bubble"><button onClick={openChat}>{line.text}</button></Floating>)}
      {showFx&&effects.map(e=>e.from===e.to?
        <Floating key={e.key} seat={e.from} kind={"sticker layer-"+(e.back??0)+(!open&&bubbles.length?" on-face":"")}><Pig item={e.item}/></Floating>:
        <GiftFlight key={e.key} event={e}/>)}
    </>}
    {open?<div ref={panel} className="chat-sheet" role="dialog" aria-label="牌桌聊天">
      <div className="chat-head drag-chat" title="拖动聊天窗口"
        onPointerDown={e=>{
          const el=panel.current;
          if(!el||e.button!==0||(e.target as HTMLElement).closest("button")||getComputedStyle(e.currentTarget).cursor!=="grab")return;
          drag.current={dx:e.clientX-el.offsetLeft,dy:e.clientY-el.offsetTop};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{
          const d=drag.current,el=panel.current;
          if(!d||!el||!e.currentTarget.hasPointerCapture(e.pointerId))return;
          locate(el,e.clientX-d.dx,e.clientY-d.dy);
          position.current={left:el.offsetLeft,top:el.offsetTop};
        }} onLostPointerCapture={()=>{drag.current=null}}>
        <b>牌桌聊天</b>
        {g?.phase==="出牌"&&g.turn===me&&<button onClick={close}>我的回合 · {Math.max(0,Math.ceil((g.deadline-secs)/1000))} 秒</button>}
        <button aria-label="收起聊天" onClick={close}>×</button></div>
      <div className="chat-log" role="log" ref={log} onScroll={e=>{
        const el=e.currentTarget;stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<42;
      }}>
        {!data.lines.length&&<div className="chat-empty">和牌友打个招呼吧<small>消息保留到本场结束</small></div>}
        {data.lines.map((line,i)=><div key={line.id}>
          {line.round!==data.lines[i-1]?.round&&<small className="chat-round">{line.round?`第 ${line.round} 局`:"等待室"}</small>}
          <div className={"chat-line"+(mineLine(line)?" own":"")}><Seal seat={line.avatar}/>
            <div><small>{line.name}</small><div dir="auto">{line.text}</div></div>
          </div>
        </div>)}
      </div>
      <div className="chat-options">
        <label><input type="checkbox" checked={showText} onChange={()=>preference("text",!showText)}/>消息气泡</label>
        <label><input type="checkbox" checked={showFx} onChange={()=>preference("fx",!showFx)}/>互动特效</label>
        <label title="轮到你出牌时，牌桌轻抖一次，金色边框明暗交替"><input type="checkbox" checked={turnFx} onChange={()=>preference("turn",!turnFx)}/>开局提醒</label>
        {count>250&&<span>{count} / 300</span>}
      </div>
      {!g?.over?composer(false):<small>本场已结束</small>}
    </div>:target!==null&&!settling?<div ref={panel} className={"reaction-menu"+(mine?" mine":"")} role="dialog" aria-label={mine?"发表情":"头像互动"}>
      <div className="chat-head"><b>{mine?"发表情":s.names[target]}</b>
        {!!wait&&<span className="fx-wait" role="status" aria-label={"还需等待 "+wait+" 秒"}>{wait}</span>}
        <button aria-label="关闭互动" onClick={close}>×</button>
      </div>
      <div className="reaction-grid">{(mine?moods:props).map((name,item)=><button key={name} title={name} aria-label={name} disabled={!!wait}
        onClick={()=>{feed.post({type:"effect",to:target,item});close()}}>
        {mine?<Pig item={item}/>:<><Gift item={item}/><span>{name}</span></>}
      </button>)}</div>
      {g?.magic&&<Equipped kit={g.magic.kits[target]} details/>}
      {!g&&!mine&&<button className="profile-link" onClick={()=>{swap(target);close()}}>{s.offered===s.members?.[target]?"取消换座邀请":"邀请换座"}</button>}
      {mine&&<button className="profile-link" onClick={()=>{close();edit()}}>修改昵称和头像</button>}
    </div>:null}
  </>;
}
