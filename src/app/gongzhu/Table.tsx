"use client";

import { useEffect, useRef, useState } from "react";
import { special,starter,inSkill,type Loadout,legal, liveScore, score, wonMatch, pigKind, ranks, options, rank, seats, sortHand, saleSeconds, turnSeconds, intermissionSeconds, type Game, type Sale } from "./game";
import { icons, room, savedSeats, type SavedSeat, type Snapshot } from "./room";
import { Social,setting } from "./Social";
import { Equipped,Modes,LoadoutEditor,RuneBag,SkillStep,RuneFlash,RuneNotice } from "./Runes";
import { Court } from "./Court";

const points=(n:number)=>n>0?"+"+n:String(n);
const red=(c:string)=>c[0]==="♥"||c[0]==="♦";
const suitNames:Record<string,string>={"♠":"黑桃","♥":"红桃","♦":"方块","♣":"梅花"};
const dirs=["self","right","top","left"];
const pips=[
  [],[],[1,13],[1,7,13],[0,2,12,14],[0,2,7,12,14],[0,2,6,8,12,14],
  [0,2,4,6,8,12,14],[0,2,4,6,8,10,12,14],[0,2,3,5,7,9,11,12,14],[0,2,3,5,6,8,9,11,12,14]
];
// Fixed pip geometry keeps mobile font metrics out of the card center.
const pipPaths:Record<string,string>={
  "♠":"M0-10C-3-6-9-3-9 2c0 5 6 6 9 2l-3 6h6L0 4c3 4 9 3 9-2 0-5-6-8-9-12Z",
  "♥":"M0 9C-4 5-10 1-10-4c0-6 7-7 10-2 3-5 10-4 10 2 0 5-6 9-10 13Z",
  "♦":"M0-10 8 0 0 10-8 0Z",
  "♣":"M0-10a4.5 4.5 0 0 1 3.5 7.3 4.5 4.5 0 1 1-2 7.8L3.5 10h-7l2-4.9a4.5 4.5 0 1 1-2-7.8A4.5 4.5 0 0 1 0-10Z",
};
function PipFace({suit,positions}:{suit:string;positions:number[]}) {
  return <svg className="pips" viewBox="0 0 100 140" aria-hidden="true">
    {positions.map(n=><path key={n} d={pipPaths[suit]} fill="currentColor"
      transform={`translate(${37+(n%3)*13} ${24+Math.floor(n/3)*23}) rotate(${n>7?180:0}) scale(.65)`}/>)}
  </svg>;
}
function Seal({seat}:{seat:number}) {
  return <svg viewBox="-54 -54 108 108" className="seal" aria-hidden="true">
    <circle r="52" fill="#0c3530" stroke="#d5ab66" strokeWidth="3"/>
    {seat<2?<use href={"/gongzhu.svg#"+(seat===0?"pig":"sheep")} transform="translate(0 8) scale(.82)"/>:
    seat===2?<path d="M8-38L-24 5H-4L-10 38 24-5H4Z" fill="#ffcd72" stroke="#fff2c6" strokeWidth="2"/>:
    seat===4?<g stroke="#16302e" strokeWidth="2.7" strokeLinejoin="round">
      <path fill="#ffd957" d="M0-42L37-23 0-3-37-23Z"/><path fill="#e6543f" d="M-37-23L0-3V42L-37 20Z"/>
      <path fill="#58bdeb" d="M0-3L37-23V20L0 42Z"/>
      <path fill="none" d="M-25-29L12-10V35M-12-36L25-16V28M25-29L-12-10V35M12-36L-25-16V28M-37-9L0 12 37-9M-37 6L0 27 37 6"/>
    </g>:
    seat===5?<g stroke="#593225" strokeWidth="2.7">
      <path d="M-35 0L-33-36Q-31-40-12-24Q0-28 12-24Q31-40 33-36L35 0C47 43-47 43-35 0Z" fill="#f3a455"/>
      <path d="M-28-15L-27-29-17-21ZM28-15L27-29 17-21Z" fill="#f68181" stroke="none"/>
      <path d="M-9-23L-7-14M0-24V-16M9-23L7-14" stroke="#a94721" strokeLinecap="round" strokeWidth="4"/>
      <path fill="#fff3d9" stroke="none" d="M-34 8Q-8 8 0-1Q8 8 34 8C31 37-31 37-34 8Z"/>
      <path d="M-21 8L-43 4M-21 12L-42 18M21 8L43 4M21 12L42 18" stroke="#532917" strokeWidth="2.5" strokeLinecap="round"/>
      {[-17,17].map(x=><circle key={x} cx={x} cy="-3" r="4" fill="#2f201c"/>)}
      <path d="M-5 6H5L0 11Z" fill="#ee7976"/><path d="M-9 14Q-5 19 0 12Q5 19 9 14" fill="none"/>
    </g>:
    seat===6?<g strokeWidth="2.4" strokeLinejoin="round">
      <path d="M1-17Q7-43 37-35Q24-13 1-17M1-17Q-8-38-29-36Q-24-19 1-17" fill="#7ec477" stroke="#225738"/>
      <path d="M0 39C-70 5-27-41 0-18C27-41 70 5 0 39Z" fill="#ffad95" stroke="#a04444"/>
      <path d="M0-18Q19-6 3 22" stroke="#d26064" fill="none"/>
      <path d="M-25 0Q-24-8-17-11" stroke="#fff2cb" strokeWidth="6" strokeLinecap="round"/>
    </g>:
    seat===7?<g transform="rotate(36)">
      <rect x="-5" y="-19" width="10" height="58" rx="4" fill="#a9bdc5"/>
      <rect x="-8" y="8" width="16" height="37" rx="6" fill="#de8347" stroke="#622f22" strokeWidth="2"/>
      <circle cy="36" r="3" fill="#552b1f"/>
      <path d="M-23-42H23L21-14Q18-5 5-4H-5Q-18-5-21-14Z" fill="#e5eef0" stroke="#799198" strokeWidth="2"/>
      <path d="M-11-33V-15M0-33V-15M11-33V-15" stroke="#38534f" strokeWidth="5" strokeLinecap="round"/>
    </g>:
    <path d="M0 32C-69-14-23-45 0-20C23-45 69-14 0 32Z" fill="#e75d50" stroke="#ffc77b" strokeWidth="3"/>}
  </svg>;
}
function AvatarPicker({avatar,change}:{avatar:number;change:(i:number)=>void}){
  return <>
    <div className="avatar-prompt" aria-live="polite">点击选择头像 · {icons[avatar]}</div>
    <div className="avatars" role="group" aria-label="选择头像">
      {icons.map((title,i)=><button type="button" key={title} title={title} aria-label={title} aria-pressed={i===avatar} onClick={()=>change(i)}><Seal seat={i}/></button>)}
    </div>
  </>;
}
function Profile({s,save,cancel}:{s:Snapshot;save:(name:string,avatar:number)=>void;cancel:()=>void}){
  const [name,setName]=useState(s.names[s.me]);
  const [avatar,setAvatar]=useState(s.avatars[s.me]);
  return <form onSubmit={e=>{e.preventDefault();if(name.trim())save(name.trim(),avatar);}}>
    <h2>昵称和头像</h2>
    <AvatarPicker avatar={avatar} change={setAvatar}/>
    <label>昵称<input maxLength={8} required value={name} placeholder="请输入昵称" onChange={e=>setName(e.target.value)}/></label>
    <div className="actions">
      <button type="button" onClick={cancel}>取消</button>
      <button className="primary" disabled={!name.trim()}>保存</button>
    </div>
  </form>;
}
function Ornament(){
  return <svg className="ornament" viewBox="0 0 280 28" aria-hidden="true">
    <path d="M0 14H100L113 6L126 14L113 22L100 14M280 14H180L167 6L154 14L167 22L180 14" stroke="currentColor" fill="none"/>
    <path d="M140 2L150 14L140 26L130 14Z M110 14l3-3 3 3-3 3Z M164 14l3-3 3 3-3 3Z" fill="currentColor"/>
  </svg>;
}
function Mark({c,sale}:{c:string;sale?:Sale}) {
  return <span className={"chip"+(red(c)?" red":"")} data-tier={sale?.type}>{c}</span>;
}
function MiniCard({c,sale}:{c:string;sale?:Sale}) {
  return <span className={"chip mini-card"+(red(c)?" red":"")} data-tier={sale?.type}>
    <span>{c[0]}</span><span>{c.slice(1)}</span>
  </span>;
}
function Collected({g,seat}:{g:Game;seat:number}) {
  const cards=sortHand(g.pile[seat]);
  if(!cards.length)return null;
  const pile=score(cards,g.sales,g.magic?.boosts),scale=g.magic?.kits[seat].overload?2:1;
  function contribution(c:string){
    if(c==="♣10")return pile.tag==="空变"?"空变 "+points(pile.points*scale)+" 分":"×"+pile.multiplier;
    // Single-card scores include sales. Only hearts reverse when all thirteen are collected.
    const full=c[0]==="♥"&&(pile.tag==="全红"||pile.tag==="大齐");
    return points(score([c],g.sales,g.magic?.boosts).points*scale*pile.multiplier*(full?-1:1))+" 分";
  }
  return <span className="pile-cards">
    {Array.from({length:Math.ceil(cards.length/6)},(_,i)=>cards.slice(i*6,i*6+6)).map((row,i)=><span className="pile-line" key={i}>
      {row.map(c=><CardHint key={c} c={c} sale={g.sales[c]} label={contribution(c)}/>)}
    </span>)}
  </span>;
}
function effect(c:string,factor:number) {
  if(c==="♠Q") return points(-100*factor);
  if(c==="♦J") return points(100*factor);
  return "×"+(c==="♣10"?2*factor:factor);
}
function SaleBadge({c,sale,boost=1,played=false}:{c:string;sale:Sale;boost?:number;played?:boolean}) {
  const value=effect(c,sale.factor*boost);
  const label=c==="♥A"?"红桃 "+value:c==="♣10"?value:value+" 分";
  return <CardHint c={c} sale={sale} label={(sale.type==="缩"?"已缩回 · ":"")+label} played={played}/>;
}
function CardHint({c,sale,label,played}:{c:string;sale?:Sale;label:string;played?:boolean}) {
  const [open,setOpen]=useState(false);
  const sold=played!==undefined;
  const tip=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const el=tip.current;
    const anchor=el?.previousElementSibling;
    if(!open||!el||!anchor)return;
    // The score drawer scrolls and the seats can move while a hint is open.
    el.showPopover?.();
    const list=anchor.closest(".ledger-list");
    const place=()=>{
      const r=anchor.getBoundingClientRect();
      const bounds=list?.getBoundingClientRect();
      if(bounds&&(r.bottom<=bounds.top||r.top>=bounds.bottom)){setOpen(false);return;}
      const half=el.offsetWidth/2;
      const center=Math.max(half+3,Math.min(innerWidth-half-3,r.left+r.width/2));
      const top=sold?r.top-el.offsetHeight-4:r.bottom+4;
      el.style.left=center+"px";
      el.style.top=Math.max(2,Math.min(innerHeight-el.offsetHeight-2,top))+"px";
    };
    place();
    window.addEventListener("resize",place);
    document.addEventListener("scroll",place,true);
    return ()=>{
      window.removeEventListener("resize",place);
      document.removeEventListener("scroll",place,true);
      el.hidePopover?.();
    };
  },[open,sold,label]);
  return <span className={sold?"sale-wrap":"pile-item"}>
    <button className={"card-info"+(sold?" sale":"")+(played?" spent":"")} aria-expanded={open}
      aria-label={c+" "+label+(sold?(played?" 已打出":" 未打出"):" 已收")}
      onPointerEnter={e=>{if(e.pointerType==="mouse")setOpen(true);}}
      onPointerLeave={e=>{if(e.pointerType==="mouse")setOpen(false);}}
      onFocus={e=>{if(e.currentTarget.matches(":focus-visible"))setOpen(true);}}
      onClick={e=>{e.currentTarget.focus({preventScroll:true});setOpen(!open||matchMedia("(hover:hover)").matches);}}
      onBlur={()=>setOpen(false)} onKeyDown={e=>{if(e.key==="Escape")setOpen(false);}}>
      <MiniCard c={c} sale={sale}/>
    </button>
    <span ref={tip} popover="manual" className="sale-effect" role="tooltip">{label}</span>
  </span>;
}
function Card({c,tier}:{c:string;tier?:Sale["type"]}) {
  const value=rank(c);
  const corner=<b>{c.slice(1)}<span>{c[0]}</span></b>;
  const portrait=["♠Q","♦J"].includes(c);
  return <span className={"card"+(red(c)?" red":"")} data-tier={tier} data-rank={value}>
    {corner}
    {c==="♣10"||c==="♥A"?<svg className="court special-emblem" viewBox="0 0 100 214" aria-hidden="true">
      <path d="M50 4 94 61V153L50 210 6 153V61Z" fill="#fff1cb" stroke="#bd8a38" strokeWidth="4"/>
      {[0,180].map(angle=><path key={angle} transform={`rotate(${angle} 50 107) translate(50 41) scale(1.5)`} fill="currentColor" d={pipPaths[c[0]]}/>)}
      <ellipse cx="50" cy="107" rx="47" ry="53" fill={red(c)?"#92223a":"#132f38"} stroke="#e9b855" strokeWidth="5"/>
      {red(c)?<path d={pipPaths["♥"]} transform="translate(50 109) scale(3.5)" fill="#fd6156" stroke="#ffdb92" strokeWidth="1"/>:
        <path d="M63 64 20 114H45L36 150 80 99H55Z" fill="#ffcb51" stroke="#fff1b5" strokeWidth="4" strokeLinejoin="round"/>}
    </svg>:portrait?<svg viewBox="-54 -109 108 218" className="court" aria-hidden="true">
      <use href={"/gongzhu.svg#"+(c==="♠Q"?"queen":"jack")}/>
    </svg>:pips[value]?<PipFace suit={c[0]} positions={pips[value]}/>
      :<Court card={c}/>}
    {corner}
  </span>;
}
const saleNames={天:"天牌",地:"地牌",卖:"已卖",强:"自动卖",技:"强制卖",缩:"已缩回"};
function SaleSummary({g,me,names}:{g:Game;me:number;names:string[]}) {
  return <div className="sale-summary" role="group" aria-label="卖牌结果">
    {special.map(c=>{
      const sale=g.sales[c];
      const owner=sale&&(sale.owner===me?"我":names[sale.owner]);
      const status=sale?saleNames[sale.type]:"未卖";
      return <div key={c} data-sale={sale?.type} aria-label={[c,status,owner].filter(Boolean).join(" ")}>
        <Card c={c} tier={sale?.type}/>
        <strong>{status}</strong>
        {sale&&<span title={owner}>{owner}</span>}
      </div>;
    })}
  </div>;
}
function TurnClock({deadline,nextDeal=false,mine=false}:{deadline:number;nextDeal?:boolean;mine?:boolean}){
  const [seconds,setSeconds]=useState(nextDeal?intermissionSeconds:turnSeconds);
  useEffect(()=>{
    const update=()=>setSeconds(Math.max(0,Math.min(turnSeconds,Math.ceil((deadline-Date.now())/1000))));
    update();
    const timer=setInterval(update,200);
    return ()=>clearInterval(timer);
  },[deadline]);
  if(nextDeal)return <p className="next-deal" role="timer">{seconds?<><strong>{seconds}</strong> 秒后开始下一局</>:"正在发牌…"}</p>;
  return <span className={"turn-clock"+(mine?" my-turn":"")+(seconds<=10?" urgent":"")} title="到时由电脑代出本手">
    <span className="turn-dial" role="timer" aria-label={"剩余 "+seconds+" 秒"}>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
        <circle cx="24" cy="24" r="21.5" opacity=".2"/>
        <circle className="time-arc" cx="24" cy="24" r="21.5" pathLength="120" strokeDasharray="120" strokeDashoffset={turnSeconds-seconds} strokeLinecap="round"/>
      </svg>{seconds}
    </span>
    {mine&&<strong role="status">我的回合</strong>}
  </span>;
}
function Rules(){
  return <div className="rules">
    <h2>311 宿舍拱猪怎么玩</h2>
    <p>四人一桌，从 0 分开始。抢羊加分，收猪扣分。红桃通常扣分，收齐 13 张就能转正。</p>
    <h3>一局怎么打</h3>
    <p>去掉大小王，每人 13 张。每轮逆时针各出一张，13 轮为一局。每局得分计入总分。</p>
    <h3>发牌时，先决定卖不卖</h3>
    <p>只有这四张牌能卖。卖出后亮给大家看，牌仍在你手里。谁收到，谁按新分值或倍数计分。</p>
    <table><thead><tr><th>特殊牌</th><th>没卖</th><th>普通卖</th><th>天 / 地</th></tr></thead>
    <tbody>{[["♠Q 猪","−100","−200","−400"],["♦J 羊","+100","+200","+400"],["♣10 变压器","×2","×4","×8"],["♥A 全部红桃","×1","×2","×4"]].map(line=><tr key={line[0]}>{line.map((t,i)=><td key={t}>{i===0?<><Mark c={t.split(" ")[0]}/> {t.split(" ")[1]}</>:t}</td>)}</tr>)}</tbody></table>
    <p><span className="chip" data-tier="天">天牌</span> 是你拿到的第一张牌，<span className="chip" data-tier="地">地牌</span> 是最后一张。两个阶段各有 {saleSeconds.天} 秒，超时算不卖。有牌的人都选好后立即继续。全桌没有可卖的牌时，倒计时到 3 秒就跳过。</p>
    <p><b>普通卖牌</b>　点亮边的手牌，可多选，再点取消。点「确认卖牌」提交，点「不卖」放弃已选牌。{saleSeconds.卖} 秒后自动提交已选的牌。</p>
    <p><b>强制卖牌</b>　每张牌只能卖一次。每个阶段结束时，若已卖出三张，第四张自动按普通卖牌计算。</p>
    <h3>轮到你，哪张牌能出？</h3>
    <p>第一局由拿到 <Mark c="♠2"/> 的人先出，不必出这张牌。之后每局由上局收到猪的人先出。</p>
    <p><b>出什么花色？</b>　按桌子中央的花色出牌。手里没有这个花色，就可以出任意一张牌，叫作垫牌。</p>
    <p><b>卖过的牌</b>　比如你卖了 <Mark c="♣10"/>，本局第一次以梅花开头的那一轮，你不能出这张牌，除非手里只有这一张梅花。其他花色同理。</p>
    <p className="example">垫牌不受限制。比如别人出梅花，你没有梅花，就可以垫出已卖的 <Mark c="♠Q"/>。</p>
    <p><b>收牌</b>　只比本轮指定花色，A 最大，2 最小。点数最大的人收走本轮分牌，下一轮先出。</p>
    <h3>收了牌，怎么算分？</h3>
    <p>把自己收到的红桃、猪和羊的分数相加，再乘自己收到的变压器倍数。没有变压器就按原分算。</p>
    <p>红桃 2 至 4 是 0 分，5 至 10 每张 −10 分，J、Q、K、A 分别是 −20、−30、−40、−50 分。卖出 <Mark c="♥A"/> 后，四家的红桃都翻倍，包括这张 A。</p>
    <p className="example">只收到没卖过的猪和变压器，本局得 −100 × 2 = −200 分。</p>
    <p><b>全红</b>　收齐 13 张红桃，红桃分由负转正。红桃 A 没卖时，红桃合计 +200 分。普通卖牌时合计 +400 分，天牌或地牌卖出时合计 +800 分。</p>
    <p><b>空变</b>　只收到变压器，得 +50 分。普通卖得 +100 分，天牌或地牌卖出得 +200 分。即使多收一张 0 分的红桃，也不算空变。</p>
    <h3>拱猪结局</h3>
    <p>每局打满 13 轮后结算。累计到以下任一分数线就要受罚。红猪和拱猪可以同时出现，最多四人一起受罚。</p>
    <p><b>拱猪</b>　累计 −1000 分或更低。</p>
    <p><b>红猪</b>　累计 +1000 分或更高。</p>
    <p><b>大齐</b>　一局收齐 16 张分牌就获胜，整场立即结束。即使同时触及分数线，也只记大齐。</p>
    <h3>进阶模式</h3>
    <p>普通模式默认开启。进阶模式最多装 9 槽，调整后自动生效。用到第 8、9 槽时自动超载，头像带火焰，每局得分和失分翻倍。减至 7 槽或以下即解除。开局后显示各家的符文。点玩家信息框查看装配和效果。已用的符文会变暗。点顶部「符文」可查看本局谁用了什么技能。</p>
    <p>卖牌结果先展示 2 秒。强制卖最多等 8 秒，首位点「使用」的人消耗一枚符文，随即结束选择。所有人都跳过也立即结束。电脑等真人跳过或超时再使用。接下来有 15 秒选择缩回和翻倍。两次选择都能看到已卖牌和卖牌人。缩回的牌仍公开、恢复原值，可首轮出。翻倍可叠加，不公开未卖牌的持有人。无人可用时自动跳过，超时视为放弃。</p>
    <p>局末先算超载，再看累计分。达到 −900 或更低，每枚膨胀神劵加 100 分。没有大齐时，红猪和拱猪都能用「苟一把」。所有受罚者都在 15 秒内同意，才会各消耗一枚续命灯，保留总分继续。有人缺灯、放弃或超时，整场结束，谁也不扣灯。</p>
    <h3>怎么看牌桌</h3>
    <figure className="table-example">
      <picture>
        <source media="(max-width: 540px)" srcSet="/gongzhu-guide-phone.jpg"/>
        <img src="/gongzhu-guide.jpg" alt="第 5 轮，桌面已有三张红桃，手中选中了红桃 10。右侧小羊收到了猪、红桃 A 和变压器。" loading="lazy"/>
      </picture>
      <figcaption>第 5 轮要出红桃。选中红桃 10，点「出牌」。</figcaption>
    </figure>
    <p>可提前选牌，不符合规则时自动取消。每手 {turnSeconds} 秒，超时由电脑代出。查看记录或玩法时继续计时。</p>
    <p>「卖」是卖牌，打出后变暗。「收」是收牌，你的收牌在右侧。悬停或点按小牌查看分值。打开「出牌记录」查看四家得分和每轮出牌。</p>
    <h3>单人练习和好友开房</h3>
    <p>单人练习时，电脑随机卖牌。没牌可卖会自动跳过你的操作，联机时等全桌统一公布。</p>
    <p>开房后 5 小时内可邀请好友。到期时打完当前一局，连续 10 分钟无人在线则提前散桌。更换邀请链接不延长时间。</p>
    <p>点自己的信息框发表情或改资料，点其他玩家的信息框可送花、干杯、敲木槌或扔鸡蛋。每人 5 秒内可互动 8 次。左下角聊天保留本场最近 300 条消息。单人消息保留在本机，好友房从入座时开始看。</p>
    <p>大厅点「加入游戏」可输入房间号、粘贴邀请链接或返回原座位。等待室能聊天、发表情。点空位即可移动，点其他在线玩家可以互动或邀请换座。双方同意后互换位置，房主和准备状态不变。点自己的座位可发表情、修改资料。房主切换模式后，好友需重新准备。好友全部准备后，房主开局，空位由电脑补齐。局间 {intermissionSeconds} 秒后自动发牌，整场结束后返回等待室重新准备。</p>
    <p>开局后最多两人候补。申请接手电脑并经房主同意后，从下一局开始，继承该座位的累计分。电脑代打的座位仍为原玩家保留。</p>
    <p>开局后主动离桌，电脑立即代打。判定掉线 30 秒后由电脑代打。10 分钟内用原浏览器点「返回牌桌」即可接手。</p>
    <p>等待室中，房主主动离桌立即交接，掉线满 120 秒由最早入座的在线好友临时代管，保留期内回来可恢复房主身份。对局中等整场结束再交接。</p>
  </div>;
}
function PlayHistory({g,names,me,summary,close}:{g:Game;names:string[];me:number;summary:boolean;close:()=>void}) {
  const [expanded,setExpanded]=useState(summary);
  const rows=g.history.slice();
  if(g.phase==="出牌") rows.push({plays:g.trick,winner:-1});
  const name=(seat:number)=>seat===me?"我":names[seat];
  return <>
    <div className="history-title"><strong>出牌记录</strong><button onClick={close}>收起 ›</button></div>
    <button className="history-summary" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <span>得分、卖牌与收牌</span><span>第 {g.round} 局　{expanded?"收起 −":"展开 ＋"}</span>
    </button>
    {expanded&&<div className="ledger-list">
      {seats.map(i=>{
        const {round,total,tag}=liveScore(g,i);
        const sold=Object.entries(g.sales).filter(([,v])=>v.owner===i);
        return <div className="ledger" key={i}>
          <div className="ledger-head"><b>{names[i]}{i===me?" · 我":""}</b><span>{tag} 本局 {points(round)}</span><strong>总分 {points(total)}</strong></div>
          {!!sold.length&&<div className="ledger-cards">卖{sold.map(([c,v])=><SaleBadge key={c} c={c} sale={v} boost={g.magic?.boosts[c]}
            played={g.pile.some(p=>p.includes(c))||g.trick.some(p=>p.card===c)}/>)}</div>}
          {!!g.pile[i].length&&<div className="ledger-cards">收<Collected g={g} seat={i}/></div>}
        </div>;
      })}
    </div>}
    <div className="history-list" tabIndex={0} aria-label="按出牌顺序，最新一轮在前">
      {!rows.length&&<p>还没有人出牌。</p>}
      {rows.reverse().map(({plays,winner},i)=>{
        const n=rows.length-i;
        return <section key={n}>
          <div className="history-round">第 {n} 轮<span>{winner===-1?"进行中":name(winner)+" 收下这一摞"}</span></div>
          <div className="history-cards">
            {plays.map(p=><div key={p.seat} className={p.seat===winner?"won":""}>
              <span title={names[p.seat]}>{name(p.seat)}</span>
              <Mark c={p.card} sale={g.sales[p.card]}/>
              {p.auto&&<small>代出</small>}
            </div>)}
            {!plays.length&&<span>等第一位玩家出牌</span>}
          </div>
        </section>;
      })}
    </div>
  </>;
}
function PigStrike() {
  return <svg className="pig-strike" viewBox="0 0 200 168" aria-hidden="true">
    <g stroke="#411c22" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path fill="#bc5147" d="M55 64Q36 54 41 11Q61 13 86 40Z"/>
      <path fill="#f58b71" d="M49 68Q53 38 96 29L90 20L111 26L110 16L129 28C163 33 188 69 183 105C181 143 139 157 93 150Q39 144 37 110Z"/>
      <path fill="#bc5147" stroke="none" d="M47 119Q132 152 173 71C207 164 70 167 47 119"/>
      <path fill="#ffb394" stroke="none" d="M50 79Q64 33 114 38Q79 48 76 79Z"/>
      <g className="pig-ear">
        <path fill="#f98a72" d="M131 48Q137 15 185 9L183 28Q198 68 151 74"/>
        <path fill="#aa3f43" stroke="none" d="M146 52Q151 33 174 25Q174 57 151 63Z"/>
      </g>
      <path fill="#fff7dc" d="M92 79L132 59Q128 99 92 79"/>
      <circle cx="108" cy="76" r="6" fill="#381820" stroke="none"/>
      <path d="M88 80L132 55" strokeWidth="8"/>
      <path d="M90 122Q112 110 124 122M145 92l-6 7M155 91l-6 7" fill="none"/>
      <g className="pig-nose">
        <path fill="#e3635d" d="M32 64Q65 72 84 94Q95 118 48 126L22 120Z"/>
        <ellipse cx="34" cy="93" rx="28" ry="32" transform="rotate(-24 34 93)" fill="#ff9889"/>
        <path fill="none" stroke="#ffd2ad" d="M15 84Q19 69 32 69"/>
        <g fill="#61202b" stroke="none" transform="rotate(-20 34 93)">
          <ellipse cx="23" cy="94" rx="6" ry="11"/><ellipse cx="44" cy="94" rx="7" ry="12"/>
        </g>
      </g>
      <path d="M149 11l-6 10-9-6M139 5l-6 8-7-6" stroke="#ffdcba" fill="none" strokeWidth="3"/>
    </g>
    <path className="snort" d="M6 80L-40 48L-9 78L-67 83L-6 94L-36 115L6 104Z" fill="#fee1bd"/>
  </svg>;
}
function RedPigDrop() {
  return <svg className="red-drop" viewBox="-180 -142 360 240" aria-hidden="true" stroke="#641419" strokeWidth="5" strokeLinejoin="round">
    {[-1,1].map(side=><g key={side} transform={"scale("+side+" 1)"}>
      <g className="red-dust" fill="#ce592d" stroke="#ffbd66" strokeWidth="3" strokeLinecap="round">
        <path d="M56 87H162Q181 74 153 72C176 49 129 33 118 58C99 22 52 40 56 87Z"/>
        <path d="M95 79Q85 49 115 71Q129 44 145 63Q150 71 136 72M125 99H162" stroke="#862a21" fill="none"/>
        <path d="M114 33L150 8L128 37L163 31L140 46Z" stroke="none" fill="#ffce81"/>
      </g>
    </g>)}
    <g className="red-pig">
      <path d="M-72 -29Q-135 -123 -82 -109L0 -68L82 -109Q135 -123 72 -29Z" fill="#f94130" stroke="#ffce67"/>
      <path d="M-78 -29Q-119 -97 -80 -91L-47 -62M78 -29Q119 -97 80 -91L47 -62" fill="#a31c26"/>
      <path d="M-94 -9Q-86 -90 0 -91T94 -9C120 107 -120 107 -94 -9Z" fill="#e83028" stroke="#ffd473"/>
      <path d="M-84 -18Q-50 -125 67 -49Q-9 -80 -84 -18Z" stroke="none" fill="#ff7051"/>
      {[-1,1].map(side=><g key={side} transform={"scale("+side+" 1)"}>
        <path d="M31 -46Q41 -32 62 -34" strokeWidth="7" strokeLinecap="round" fill="none"/>
        <ellipse cx="47" cy="-12" rx="14" ry="17" fill="#3b1621" stroke="none"/>
        <circle cx="42" cy="-19" r="6" fill="#fff9d8" stroke="none"/>
        <circle cx="54" cy="-10" r="3" fill="#fff" stroke="none"/>
        <path d="M36 -1Q48 -9 60 -3Q50 12 36 -1" fill="#a8e9ff" stroke="none"/>
        <path d="M57 14h14" stroke="#ff9779" strokeWidth="11" strokeLinecap="round"/>
      </g>)}
      <path d="M-16 57Q-9 45 0 50Q9 45 16 57" strokeLinecap="round" strokeWidth="6" fill="none"/>
      <g className="red-tear">
        <path d="M60 -2C57 8 48 14 49 22C50 36 71 33 70 20Q68 12 60 -2Z" fill="#88dfff" stroke="#fff6dc" strokeWidth="2"/>
        <path d="M59 12L56 19" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
      </g>
      <ellipse rx="43" ry="29" cy="13" fill="#ff8261" stroke="#a41622"/>
      <path d="M-16 5v14M16 5v14" strokeWidth="11" strokeLinecap="round"/>
      <g className="red-crown">
        <path d="M-38 -73L-46 -119L-19 -100L0 -131L19 -100L46 -119L38 -73Z" fill="#ffbd3a" stroke="#fff0a4"/>
        <path d="M0 -108L10 -95L0 -82L-10 -95Z" stroke="none" fill="#ca2128"/>
      </g>
    </g>
  </svg>;
}
function VictoryArt() {
  const cards=[...ranks.map(r=>"♥"+r),"♠Q","♦J","♣10"];
  return <div className="podium" aria-hidden="true">
    <div className="rays"/>
    <svg viewBox="-180 -180 360 360" className="prize">
      <circle r="116" stroke="#ffe8ac" fill="none" strokeDasharray="1 5" strokeWidth="3"/>
      <g>
        <defs>
          <radialGradient id="sweep-gem" cy=".42">
            <stop stopColor="#9c549b"/><stop offset=".48" stopColor="#582968"/><stop offset="1" stopColor="#1d103e"/>
          </radialGradient>
          <linearGradient id="sweep-gold" x1="0" y1="0" x2=".3" y2="1">
            <stop stopColor="#fff9d0"/><stop offset=".35" stopColor="#f9ba55"/><stop offset=".58" stopColor="#fff5ba"/><stop offset="1" stopColor="#db8531"/>
          </linearGradient>
        </defs>
        <circle r="99" stroke="url(#sweep-gold)" strokeWidth="4" fill="url(#sweep-gem)"/>
        <g className="sweep-ring" fill="none" stroke="#ffd794">
          <circle r="92" strokeDasharray="1 5" strokeWidth="3"/>
          {cards.map((c,i)=><g key={c} transform={"rotate("+22.5*i+")"}>
            <path d="M-17-85Q0-78 17-85L0-91Z" fill="#c87dca" fillOpacity=".27" strokeWidth=".65"/>
            <path d="M0-97 3-91 0-86-3-91Z" fill="#ffe49d"/>
          </g>)}
        </g>
        <circle r="82" stroke="#f7d594" strokeWidth=".9" fill="none"/>
        <g className="sweep-crown" fill="url(#sweep-gold)">
          <path d="M-25-65-12-56 0-76 12-56 25-65 19-47H-19Z"/>
          <path d="M0-65 5-57 0-51-5-57Z" fill="#931e53" stroke="#fff1bd"/>
          <path d="M-17-43H17" stroke="#ffd58a" strokeWidth="3" strokeLinecap="round"/>
          {["♠","♥","♦","♣"].map((icon,i)=><text key={icon} x={[-51,-34,34,51][i]} y={i===0||i===3?-31:-44} fontSize="17" textAnchor="middle" fill={i===0||i===3?"#ffe6a8":"#ff9b89"}>{icon}</text>)}
        </g>
        {cards.map((c,i)=><g key={c} transform={"rotate("+22.5*i+") translate(0 -135)"}>
          <g className="orbit-card" style={{animationDelay:(.07*i)+"s"}}>
            <rect x="-20" y="-31" width="40" height="62" rx="5" fill="#fffae9" stroke="#f9ba51" strokeWidth="2"/>
            <g transform={i>4&&i<12?"rotate(180)":undefined} textAnchor="middle" fill={red(c)?"#b52435":"#132d2a"} fontWeight="800">
              <text y="-3" fontSize="23">{c[0]}</text><text y="20" fontSize="20">{c.slice(1)}</text>
            </g>
          </g>
        </g>)}
        <g className="sweep-seal" textAnchor="middle" fill="#fff2c1">
          <text y="24" fontSize="70" fontFamily="Ma Shan Zheng, KaiTi, serif" stroke="#682338" strokeWidth="3" paintOrder="stroke">大齐</text>
          <path d="M-61 31Q0 41 61 31L51 54Q0 64-51 54Z" fill="#842356" stroke="#ffcf77" strokeWidth="1.6"/>
          <text y="51" fontWeight="800" fontSize="15" letterSpacing="2">十六张全收</text>
          <path d="M-24 65H-6L0 60L6 65H24L6 67L0 73L-6 67Z" fill="#ffc75c"/>
        </g>
      </g>
      {Array.from({length:16},(_,i)=><g key={i} transform={"rotate("+i*22.5+") translate(0 -172)"}>
        <use className="glint" style={{animationDelay:(i%5*.19)+"s"}} href="/gongzhu.svg#spark"/>
      </g>)}
    </svg>
  </div>;
}
function MatchFinale({s}:{s:Snapshot}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const g=s.game!;
  const winners=seats.filter(i=>wonMatch(g,i));
  const victory=winners.length>0;
  const shown=victory?winners:seats.filter(i=>pigKind(g,i));
  const title=victory?"大齐获胜":shown.length>1?shown.length+" 人同时受罚":pigKind(g,shown[0])==="红猪"?"红猪受罚":"拱猪";
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const timer=setTimeout(()=>el.close(),5000);
    return ()=>{clearTimeout(timer);el.close();};
  },[]);
  return <dialog ref={dialog} className={victory?"pig-award victory sweep":"pig-award"} aria-label={title}>
    <div className="finale">
      <h2>{title}</h2>
      <div className="targets" data-count={shown.length}>
        {shown.map(i=><div className="target" data-kind={pigKind(g,i)} key={i}>
          {victory?<VictoryArt/>:<div className="impact">
            <Seal seat={s.avatars[i]}/>
            {pigKind(g,i)==="红猪"?<RedPigDrop/>:<>
            <svg className="hit-marks" viewBox="0 0 100 100" aria-hidden="true">
              <path fill="#ff956e" d="M41 59L9 55L35 48L14 27L47 44L51 15L60 43L80 33L65 54L82 66L59 62L45 88Z"/>
              <path fill="#ffe4c0" d="M49 58L28 51L48 52L42 40L55 50L61 43L58 56Z"/>
            </svg>
            <PigStrike/>
            </>}
          </div>}
          {!victory&&title!=="拱猪"&&<span className="pig-kind">{pigKind(g,i)}</span>}
          <b>{victory&&<Seal seat={s.avatars[i]}/>}{s.names[i]}</b><span>累计 <strong>{points(g.totals[i])}</strong> 分</span>
        </div>)}
      </div>
      <button onClick={()=>dialog.current?.close()}>查看计分表 ›</button>
    </div>
  </dialog>;
}
function Ready({s,session}:{s:Snapshot;session:ReturnType<typeof room>}) {
  if(s.game?.over){
    if(!s.presence)return <button className="primary" onClick={session.start}>再来一场</button>;
    return s.expired?null:<button className="primary" onClick={()=>session.manage("returnLobby")}>返回等待室</button>;
  }
  const waiting=s.names.filter((_,i)=>!s.bots[i]&&!(s.acting&&s.presence?.[i]==="away")&&(!s.prepared[i]||s.presence?.[i]==="away"));
  const empty=s.bots.filter(Boolean).length;
  if(s.me!==s.host) return <button className="primary" onClick={()=>session.send({action:"ready"})}>{s.prepared[s.me]?"取消准备":"准备"}</button>;
  return <button className="primary" disabled={!!waiting.length} onClick={session.start}>
    {waiting.length?"等待 "+waiting.length+" 人准备":empty?"补 "+empty+" 位电脑并开局":"开始发牌"}</button>;
}
function PresenceNotice({s}:{s:Snapshot}){
  const message=s.names.map((name,i)=>s.presence?.[i]==="away"?name+" 已离线":s.presence?.[i]==="bot"?name+" · 电脑代打":"").filter(Boolean).join("，");
  return message?<div className="presence-notice" role="status" key={message}>{message}</div>:null;
}
function TableGame({s,session,leave,react}:{react:(seat:number)=>void;s:Snapshot;session:ReturnType<typeof room>;leave:()=>void}) {
  const {names,me,bots}=s;
  const g=s.game!;
  const [choice,select]=useState({trick:-1,card:""});
  const [now,tick]=useState(Date.now);
  const timed=["天","地","卖","发牌"].includes(g.phase);
  useEffect(()=>{
    if(!timed)return;
    const timer=setInterval(()=>tick(Date.now()),80);
    return ()=>clearInterval(timer);
  },[timed]);
  const duration=(g.phase==="天"||g.phase==="地"||g.phase==="卖")?saleSeconds[g.phase]*1000:0;
  const left=Math.min(duration,Math.max(0,g.deadline-now));
  const available=options(g,me);
  const selling=timed&&g.phase!=="发牌";
  const canSell=selling&&available.length>0&&!g.ready[me]&&left>0;
  const quickSale=g.phase==="天"||g.phase==="地";
  const pending=g.pending[me];
  const mine=g.phase==="出牌"&&g.turn===me;
  const playable=mine?legal(g):[];
  const choosing=g.phase==="出牌"||g.phase==="收牌";
  // Once our card is on the table, a new selection belongs to the next trick.
  const targetTrick=g.count+(g.trick.some(p=>p.seat===me)?1:0);
  const candidate=choosing&&choice.trick===targetTrick?choice.card:"";
  const invalid=mine&&candidate&&!playable.includes(candidate);
  const pick=invalid?"":candidate;
  const myScore=liveScore(g,me);
  // Every sold card goes into a scoring pile once its trick is complete.
  const played=new Set([...g.pile.flat(),...g.trick.map(p=>p.card)]);
  const forced=g.count===0&&Object.keys(g.sales).find(c=>g.sales[c].owner===me&&g.sales[c].type==="强");
  const cards=g.hands[me];
  const hand=g.phase==="发牌"?cards:sortHand(cards);
  const split=hand.length>8?Math.ceil(hand.length/2):hand.length;
  const suit=g.trick[0]?.card[0];
  const blocked=mine?cards.filter(c=>g.sales[c]&&!g.led.includes(c[0])&&(!suit||c[0]===suit)&&!playable.includes(c)):[];
  const hint=g.phase==="收牌"?(g.turn===me?"你":names[g.turn])+" 收下这一摞"
    :!mine&&s.presence?.[g.turn]==="away"?names[g.turn]+" 离线，等待返回"
    :!mine?"等待 "+names[g.turn]+" 出牌"
    :!suit?"你先出牌"
    :cards.some(c=>c[0]===suit)?<>请出 <span role="img" aria-label={suitNames[suit]}><Mark c={suit}/></span></>:"可出任意牌";
  if(g.phase==="结算"){
    const low=Math.min(...g.totals),high=Math.max(...g.totals);
    return <section className="result">
    <PresenceNotice s={s}/>
    {g.over&&seats.some(i=>wonMatch(g,i)||pigKind(g,i))&&<MatchFinale s={s}/>}
    <h1>{g.over?"整场结束":"第 "+g.round+" 局结算"}</h1><Ornament/>
    <RuneFlash g={g} names={names}/>
    <table><thead><tr><th>玩家</th><th>本局</th><th>累计</th></tr></thead><tbody>
      {g.results.map((r,i)=>{
        const lost=g.over&&pigKind(g,i);
        const extreme=low===high?null:g.totals[i]===low?"最低分":!lost&&high>0&&g.totals[i]===high?"最高分":null;
        const won=g.over&&wonMatch(g,i);
        return <tr key={i} className={won?"winner":lost?"pig-hit":undefined}><td>
          <div className="result-name">
            {g.over&&<span className="result-avatar"><Seal seat={s.avatars[i]}/></span>}
            <span>{names[i]} {s.presence?.[i]==="away"?"离线":s.presence?.[i]==="bot"?"电脑代打":""} {r.tag&&<b className="round-tag" data-kind={r.tag}>{r.tag}</b>} {lost&&<b className="round-tag" data-kind={lost}>{lost}</b>}</span>
          </div>
        <small>{r.tag==="空变"?"只收到了变压器":"（"+[r.red,r.pig,r.sheep].map((n,j)=>j&&n<0?" − "+(-n):j?" + "+n:n).join("")+"）× "+r.multiplier}{g.magic?.kits[i].overload?" · 超载 ×2":""}</small>{!!g.magic?.shield[i]&&<small>膨胀神劵 · 保护 +{g.magic.shield[i]}</small>}{g.magic?.uses?.some(u=>u.seat===i&&u.id===4)&&<small>苟一把 · 续一局</small>}</td>
        <td>{points(r.points)}</td><td><span data-rank={extreme} title={extreme??undefined}>{points(g.totals[i])}</span></td></tr>;
      })}</tbody></table>
    {g.over?<><p>本场共 {g.round} 局，{g.round*13} 轮</p>
      <div className="actions rematch"><button onClick={leave}>退出</button><Ready s={s} session={session}/></div>
      {s.presence&&<small>{s.expired?"房间已到期，本场结束。":"返回等待室，重新准备后开局。"}</small>}</>
      :<TurnClock deadline={g.deadline} nextDeal/>}
    </section>;
  }
  return <section className="board">
    <PresenceNotice s={s}/>
    {choosing&&!!g.magic?.uses?.length&&<RuneNotice g={g} names={names} avatar={i=><Seal seat={s.avatars[i]}/>}/>}
    {g.phase==="公布"||inSkill(g)?<div className="field rune-field"><div className="skill-people">{seats.map(i=><button key={i} onClick={()=>react(i)}><span className="social-face" data-hot={g.magic?.kits[i].overload} data-seat={i}><Seal seat={s.avatars[i]}/></span><b>{i===me?"我":names[i]}</b></button>)}</div><SkillStep key={g.phase} g={g} names={names} me={me} send={session.send}>
        {g.phase!=="续局"&&<SaleSummary g={g} me={me} names={names}/>}
      </SkillStep></div>:<><div className="field">
      <div className="stamp"><span>第 {g.round} 局</span> <span>{g.count+1} / 13 轮</span></div>
      {seats.map(i=>{
        const pos=dirs[(i-me+4)%4];
        const status=s.presence?.[i];
        const {round,total}=i===me?myScore:liveScore(g,i);
        const sold=Object.entries(g.sales).filter(([,x])=>x.owner===i);
        return <div className={"player "+pos+(i===g.turn?" active":"")} key={i}>
          <button className="seat-interact" aria-haspopup="dialog" aria-label={i===me?"发表情或修改资料":"和"+names[i]+"互动"} onClick={()=>react(i)}/>
          <span className="sold">{!!sold.length&&<span aria-label="卖牌">卖</span>}{sold.map(([c,v])=><SaleBadge key={c} c={c} sale={v} boost={g.magic?.boosts[c]} played={played.has(c)}/>)}</span>
          <span className="social-face" data-hot={g.magic?.kits[i].overload} data-seat={i}><Seal seat={s.avatars[i]}/></span>
          <div className="seat-name"><b>{names[i]}</b>{status==="away"||status==="bot"?<small className="away">{status==="away"?"离线":"电脑代打"}</small>:(i===me||bots[i])&&<small>{i===me?"我":"电脑"}</small>}{g.magic&&<Equipped kit={g.magic.kits[i]}/>}</div>
          <span className={Math.abs(total)>=1000?"score-total danger":"score-total"} key={total} aria-live="polite">总分 {points(total)}</span>
          <span className="score-round">本局 {points(round)}</span>
          <span className="collected">{!!g.pile[i].length&&<><span aria-label="收牌">收</span><Collected g={g} seat={i}/></>}</span>
        </div>;
      })}
      <div className="arena">{timed?<div className="auction">
        <h2 data-tier={g.phase}>{g.phase==="发牌"?"正在发牌":g.phase==="卖"?"普通卖牌":g.phase+"牌阶段"}</h2>
        {selling&&<><div className="clock"><progress max={duration} value={left}/> {Math.ceil(left/1000)} 秒</div>
        <p>{!available.length?"你没有可卖的牌":g.ready[me]?(pending.length?"已确认卖出":"已确认不卖"):available.map(c=><Mark key={c} c={c}/>)}</p>
</>}
      </div>:<div className="trick">{g.trick.map(p=><div key={p.card} className={"played "+dirs[(p.seat-me+4)%4]}><Card c={p.card} tier={g.sales[p.card]?.type}/>{p.auto&&<span className="autoplay">超时代出</span>}</div>)}{g.phase==="出牌"&&!mine&&!bots[g.turn]&&s.presence?.[g.turn]==="online"&&<div className={"opponent-clock "+dirs[(g.turn-me+4)%4]}><TurnClock deadline={g.deadline} key={g.deadline}/></div>}{mine&&<div className={suit?"turn-center following":"turn-center"}><TurnClock deadline={g.deadline} mine key={g.deadline}/></div>}{suit?<span className={"lead-suit"+(red(suit)?" red":"")} role="img" aria-label={"本轮花色为"+suitNames[suit]}>{suit}</span>:!mine&&bots[g.turn]&&<div className="watermark"><Ornament/>311<Ornament/></div>}</div>}</div>
    </div>
    <div className="controls" aria-live="polite">
      {choosing&&<>
        <div className="play-action">
          <button className="primary" disabled={!playable.includes(pick)} onClick={()=>{session.send({action:"play",card:pick});select({trick:-1,card:""})}}>出牌 {pick&&<span className={red(pick)?"red":""}>{pick}</span>}</button>
          <aside className="my-pile" aria-label="我的本局得分与收牌">
            <div className="pile-title"><span>收 {g.pile[me].length} 张</span>本局 <strong key={myScore.round}>{points(myScore.round)}</strong></div>
            {g.pile[me].length?<Collected g={g} seat={me}/>:<span>暂无收牌</span>}
          </aside>
        </div>
        <small>
          {forced&&<strong>已卖三张，<Mark c={forced}/> 自动卖出 ×2</strong>}
          {invalid&&"预选已取消 · "}
          {hint}
          {!!blocked.length&&<>，{suit?"暂不能出":"不能先出"}{blocked.map(c=><Mark c={c} key={c}/>)}</>}
          {!mine&&g.phase==="出牌"&&cards.length>0&&(pick?" · 已预选":" · 可预选")}
        </small>
      </>}
      {canSell&&<>
        <div className="actions sale-choice">
          <button onClick={()=>session.send({action:quickSale?"ready":"pass"})}>不卖</button>
          <button className="primary" disabled={!quickSale&&!pending.length}
            onClick={()=>session.send(quickSale?{action:"sell",card:available[0]}:{action:"ready"})}>
            {quickSale?"卖出":"确认卖牌"}
          </button>
        </div>
        {!quickSale&&<small>{pending.length?<>已选 {pending.map(c=><Mark key={c} c={c}/>)}，再点取消</>:available.length>1?"点选亮边手牌，可多选":"点选亮边手牌"}</small>}
      </>}
      {quickSale?<small className="tier-note" data-tier={g.phase}>该阶段卖牌效果翻倍再翻倍</small>:timed&&!canSell&&<span>{g.phase==="发牌"?"每人 13 张":"等待公布"}</span>}
    </div>
    </>}
    <div className="hand" data-count={hand.length} aria-label="我的手牌">
      {[hand.slice(0,split),hand.slice(split)].map((row,n)=><div key={n}>{row.map(c=>{
        const enabled=selling?canSell&&!quickSale&&available.includes(c):choosing&&(!mine||playable.includes(c));
        const selected=choosing?pick===c:g.phase==="卖"&&g.pending[me].includes(c);
        const offer=available.includes(c)&&(!g.ready[me]||g.pending[me].includes(c));
        const tier=g.sales[c]?.type??(offer&&(g.phase==="天"||g.phase==="地")?g.phase:undefined);
        return <button key={c} aria-label={c} aria-pressed={selected} disabled={!enabled}
          className={(canSell&&offer?"offered ":"")+(selected?"selected ":"")+(enabled?"enabled ":"")+((mine||selling&&available.length)&&!enabled&&!offer?"dim":"")}
          onClick={()=>selling?session.send({action:"sell",card:c}):select({trick:targetTrick,card:selected?"":c})}>
          <Card c={c} tier={tier}/>
        </button>;
      })}</div>)}
    </div>
  </section>;
}

export default function Table() {
  const [turnFx,setTurnFx]=useState(true);
  const [advanced,mode]=useState(false);
  const [switching,switchMode]=useState<boolean|null>(null);
  const [snap,set]=useState<Snapshot|null>(null);
  const [kit,equip]=useState<Loadout>(starter);
  const pendingKit=useRef<Loadout|null>(null);
  const kitTimer=useRef<number|undefined>(undefined);
  function flushKit(){
    window.clearTimeout(kitTimer.current);
    kitTimer.current=undefined;
    const next=pendingKit.current;
    pendingKit.current=null;
    if(next&&snap?.advanced&&!snap.game)session.current?.manage("loadout",{loadout:next});
  }
  function changeKit(next:Loadout){
    equip(next);
    if(!snap)return;
    // Send the first edit immediately to clear readiness. Merge rapid taps.
    if(kitTimer.current===undefined)session.current?.manage("loadout",{loadout:next});
    else pendingKit.current=next;
    window.clearTimeout(kitTimer.current);
    kitTimer.current=window.setTimeout(flushKit,160);
  }
  const [busy,wait]=useState(false);
  const [saved,remember]=useState<SavedSeat[]>([]);
  const [entry,enterCode]=useState("");
  const [joinError,joinWarning]=useState("");
  const [invite,setInvite]=useState("");
  const [avatar,setAvatar]=useState(0);
  const [name,nickname]=useState("");
  const [copied,copy]=useState(false);
  const [expired,mark]=useState(false);
  const expires=snap?.expires;
  const [soon,warn]=useState(false);
  useEffect(()=>{
    mark(false);
    warn(false);
    if(!expires)return;
    const warning=setTimeout(()=>warn(true),Math.max(0,expires-Date.now()-600000));
    const timer=setTimeout(()=>mark(true),Math.max(0,expires-Date.now()));
    return ()=>{clearTimeout(timer);clearTimeout(warning)};
  },[expires]);
  const [remove,choose]=useState({seat:0,name:"",id:-1});
  const [target,react]=useState<number|null>(null);
  const [panel,show]=useState("");
  const [summary,setSummary]=useState(false);
  function records(expanded:boolean){setSummary(expanded);open("history");}
  const dialog=useRef<HTMLDialogElement>(null);
  const session=useRef<ReturnType<typeof room>|null>(null);
  useEffect(()=>{
    setTurnFx(setting("turn"));
    const id=location.hash.slice(1);
    if(id)setInvite(id.toUpperCase());
    remember(savedSeats(id.toUpperCase()));
    return ()=>{window.clearTimeout(kitTimer.current);session.current?.stop()};
  },[]);
  const acceptInvite=!busy&&(!snap||!!snap.error);
  useEffect(()=>{
    if(!acceptInvite)return;
    function changed(){
      const id=location.hash.slice(1).toUpperCase();
      setInvite(id);
      remember(savedSeats(id));
      set(null);
    }
    window.addEventListener("hashchange",changed);
    return ()=>window.removeEventListener("hashchange",changed);
  },[acceptInvite]);
  function launch(online:boolean,seat?:SavedSeat,roomCode=invite){
    dialog.current?.close();
    session.current?.stop();
    react(null);
    set(null);wait(true);
    const code=seat?.invite??roomCode;
    if(!code&&location.hash)history.replaceState(null,"",location.pathname);
    setInvite(code);
    let receivedKit=false;
    session.current=room(seat?.name??name.trim(),avatar,code,online,s=>{
      wait(false);
      if(s.error){
        remember(savedSeats(code));
        dialog.current?.close();
      }
      if(!receivedKit&&s.loadout){
        receivedKit=true;
        equip(s.loadout);
      }
      if(s.presence&&s.me>=0){
        nickname(s.names[s.me]);
        setAvatar(s.avatars[s.me]);
      }
      set(s);
    },seat,advanced,kit);
  }
  function open(key:string){show(key);dialog.current?.showModal();}
  function joinMenu(){
    remember(savedSeats(invite));
    enterCode(invite);joinWarning("");
    open("join");
  }
  function joinRoom(){
    let raw=entry.trim();
    if(/^https?:\/\//i.test(raw)){
      try{
        const url=new URL(raw);
        raw=url.pathname.replace(/\/$/,"")==="/gongzhu"?url.hash:"";
      }catch{raw=""}
    }
    const code=raw.replace(/^#/,"").toUpperCase();
    if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))return joinWarning("请输入 8 位房间号，或粘贴完整的邀请链接。");
    const seats=savedSeats(code);
    if(seats.length){remember(seats);enterCode(code);joinWarning("");show("join");return}
    launch(true,undefined,code);
  }
  const running=!!snap?.game&&!snap.game.over&&!!snap.presence;
  function exit(){
    dialog.current?.close();
    if(snap&&!snap.error)session.current?.quit();
    else session.current?.stop();
    session.current=null;
    set(null);wait(false);copy(false);setInvite("");
    remember(savedSeats(""));
    history.replaceState(null,"",location.pathname);
  }
  const game=snap?.game;
  useEffect(()=>{
    if((panel==="kit"&&(game||snap&&!snap.advanced))||(panel==="bag"&&!game))dialog.current?.close();
  },[panel,game,snap]);
  useEffect(()=>{
    if((panel==="room"&&!running)||(panel==="profile"&&game?.over))dialog.current?.close();
  },[panel,running,game?.over]);
  const home=!snap&&!busy;
  const owner=!!snap&&snap.me>=0&&snap.me===snap.host;
  useEffect(()=>{
    if(!owner||snap?.error||snap?.advanced===switching||game)switchMode(null);
  },[owner,snap?.error,snap?.advanced,switching,game]);
  const admin=owner&&!snap?.acting;
  const queue=snap?.queue??[];
  const candidate=queue.find(q=>q.id===snap?.waiting);
  const pending=owner?queue.filter(q=>q.request!==undefined).length:0;
  const invitation=snap&&!expired&&<input readOnly className="invite-link" aria-label="邀请链接" onFocus={e=>e.target.select()} value={snap.link}/>;
  const copyLink=snap&&!expired&&<button disabled={!snap.link} onClick={async()=>{try{await navigator.clipboard.writeText(snap.link);copy(true);}catch{document.querySelector<HTMLInputElement>(".invite-link")?.select();}}}>{copied?"已复制":"复制邀请链接"}</button>;
  const deadline=snap&&<div className="validity">{expired?"房间到期，打完本局结束":(soon?"不足 10 分钟 · ":"链接有效期 5 小时 · ")+new Date(snap.expires).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})+" 到期"}</div>;
  const edit=()=>open("profile");
  const social=snap&&!snap.error&&snap.me>=0&&snap.match!==undefined&&session.current?.feed?
    <Social key={snap.match} feed={session.current.feed} swap={i=>session.current?.manage("changeSeat",{seat:i,id:snap.members?.[i]??-1})} s={snap} target={target} react={react} edit={edit} Seal={Seal} turnFx={turnFx} setTurnFx={setTurnFx}/>:null;
  const myTurn=game?.phase==="出牌"&&game.turn===snap?.me;
  return <main className="gz" data-turn={myTurn?(turnFx?"live":"still"):undefined}>
    <div className="suits" aria-hidden="true">{["♠","♥","♣","♦"].map(s=><i key={s}>{s}</i>)}</div>
    <header>{home?<a href="https://www.yeagerzhao.com/zh/product">‹　我的项目</a>:<button onClick={()=>snap&&!snap.error?open("exit"):exit()}>‹　离桌</button>}
      {!home&&<strong>311 宿舍拱猪</strong>}
      <nav>{game?.magic&&<button className="bag-link" onClick={()=>open("bag")}>符文</button>}{running&&<button onClick={()=>open("room")}>{pending?"申请 "+pending:expired?"末局":soon?"即将到期":"房间"}</button>}{game&&<button aria-haspopup="dialog" onClick={()=>records(!["出牌","收牌","结算"].includes(game.phase))}>出牌记录</button>}<button onClick={()=>open("rules")}>玩法</button></nav>
    </header>
    {home&&<section className="lobby">
      <div className="art" role="img" aria-label="猪、羊、红桃和变压器四张特殊牌"/>
      <h1><span>311</span> 宿舍拱猪</h1><Ornament/>
      <Modes advanced={advanced} change={mode} edit={()=>open("kit")}/>
      <AvatarPicker avatar={avatar} change={setAvatar}/>
      <input aria-label="昵称" placeholder="你的昵称（选填）" maxLength={8} value={name} onChange={e=>nickname(e.target.value)}/>
      <div className="actions home-actions">
        <button className={invite?undefined:"primary"} onClick={()=>launch(false)}>单人游戏</button>
        <button className={invite?"primary":undefined} onClick={()=>invite&&!savedSeats(invite).length?launch(true):joinMenu()}>加入游戏</button>
        <button onClick={()=>launch(true,undefined,"")}>好友开房</button>
      </div>
      {invite&&<button className="invite-hint" onClick={joinMenu}>受邀加入 · {invite}</button>}
    </section>}
    {busy&&<p>正在连接牌桌…</p>}
    {snap?.error&&<section><p>{snap.error}</p>{saved.length>0&&<button className="primary" onClick={()=>launch(true,saved[0])}>返回牌桌</button>}<button onClick={exit}>返回大厅</button></section>}
    {snap&&candidate&&<section className="waiting waiting-queue">
      <h1>候补席</h1><Ornament/>
      <p role="status">{expired?"本局结束后房间关闭":candidate.approved!==undefined?"房主已同意，下一局接手 "+snap.names[candidate.approved]:candidate.request!==undefined?"等待房主确认":snap.available?.length?"可从下一局接手电脑，继承该座位的累计分。":"暂无空位，有空位时自动入座。"}</p>
      {!expired&&candidate.approved===undefined&&snap.available?.map(i=><div className="room-line" key={i}><span>{snap.names[i]} · 累计 {points(snap.totals?.[i]??0)}</span>
        <button disabled={candidate.request===i} onClick={()=>session.current?.manage("apply",{seat:i})}>{candidate.request===i?"已申请":"申请接手"}</button></div>)}
      {deadline}<p className="waiting-help">请保持连接，离开后需重新候补。</p>
    </section>}
    {snap&&!snap.error&&!candidate&&!game&&<section className="waiting">
      <h1>好友牌桌</h1>
      <Modes advanced={!!snap.advanced} pending={switching!==null} change={owner?v=>{
        if(v===snap.advanced||switching!==null)return;
        switchMode(v);session.current?.manage("mode",{advanced:v});
      }:undefined} edit={()=>open("kit")}/>
      <p role="status">{owner?snap.acting?"你是临时房主。开局后离线玩家由电脑代打。":"你是房主，空位由电脑补齐。":snap.presence?.[snap.host]==="away"?"房主已离线，满 120 秒后自动交接。":snap.prepared[snap.me]?"已准备，等待开局。":"请点击「准备」。"}</p>
      <div className="chairs">{snap.names.map((n,i)=><span key={i}>
        {snap.presence?.[i]==="online"&&<button className="seat-choice"
          aria-label={n?(i===snap.me?"发表情或修改资料":"和"+n+"互动"):"移到 "+(i+1)+" 号位"}
          onClick={()=>n?react(i):session.current?.manage("changeSeat",{seat:i,id:-1})}/>}
        {n?<span className="social-face" data-hot={snap.flames?.[i]} data-seat={i}><Seal seat={snap.avatars[i]}/></span>:<span className="empty-seat" aria-hidden="true">＋</span>}{n||"空位"}{i===snap.me?" · 我":""}<small>{snap.presence?.[i]==="away"?(i===snap.host?"房主 · 离线":"离线"):i===snap.host?(snap.acting?"临时房主":"房主"):!n?"等待加入":snap.prepared[i]?"已准备":"未准备"}</small>
        {n&&snap.offered!==undefined&&snap.offered===snap.members?.[i]&&<small>已邀请 · 点此取消</small>}
        {admin&&i!==snap.me&&n&&<>
          <button onClick={()=>{choose({seat:i,name:n,id:snap.members?.[i]??-1});open("kick");}}>移出</button>
          {snap.presence?.[i]==="online"&&<button onClick={()=>{choose({seat:i,name:n,id:snap.members?.[i]??-1});open("transfer");}}>转让</button>}
        </>}</span>)}</div>
      {snap.requests?.map(i=><div className="room-line" key={i} role="status"><span>{snap.names[i]} 邀请你换座</span>
        {[false,true].map(allow=><button key={String(allow)} onClick={()=>session.current?.manage("swapReply",{seat:i,id:snap.members?.[i]??-1,allow})}>{allow?"同意换座":"拒绝"}</button>)}
      </div>)}
      <div className="room-number">房间号 <strong>{snap.link.split("#")[1]}</strong></div>
      {deadline}{invitation}
      <div className="actions">{copyLink}
      {switching!==null?<button disabled className="primary">正在切换模式…</button>:session.current&&<Ready s={snap} session={session.current}/>}</div>
      <p className="waiting-help">点空位移动，点座位互动或换座<br/>连续 10 分钟无人在线将散桌</p>
      {admin&&<div className="manage-room"><button onClick={()=>open("renew")}>更换邀请链接</button><button onClick={()=>open("dissolve")}>解散房间</button></div>}
    </section>}
    {game&&session.current&&<TableGame s={snap} react={react} session={session.current} leave={()=>open("exit")}/>}
    {social}
    <dialog className={panel==="kit"?"kit-dialog":panel==="profile"?"profile":panel==="history"?"history-drawer":panel==="rules"?"rulebook":["transfer","renew","dissolve","kick","exit"].includes(panel)?"confirmation":undefined}
      aria-label={panel==="history"?"本局出牌记录":panel==="profile"?"昵称和头像":undefined} ref={dialog} onClose={()=>{if(panel==="kit")flushKit();show("")}}
      onClick={e=>{if(panel==="history"&&e.target===e.currentTarget&&e.clientX<e.currentTarget.getBoundingClientRect().left)dialog.current?.close();}}>
      {panel!=="history"&&<button className="close" aria-label="关闭" onClick={()=>dialog.current?.close()}>×</button>}
      {panel&&game?.phase==="出牌"&&game.turn===snap?.me&&<div className="clock-notice">轮到你了 <TurnClock deadline={game.deadline}/></div>}
      {panel==="kit"?<LoadoutEditor items={kit.items} change={changeKit}/>:panel==="bag"&&snap&&game?.magic?<RuneBag g={game} me={snap.me} names={snap.names}/>:panel==="join"||panel==="code"?<div className="join-room">
        {panel==="join"&&saved.length?<><h2>返回当前牌桌？</h2>
          {saved.map(seat=><div key={seat.token}><p>房间号 {seat.invite}</p><button className="primary resume" onClick={()=>launch(true,seat)}>返回牌桌</button></div>)}
          <button onClick={()=>{enterCode("");show("code")}}>加入其他房间</button>
        </>:<form onSubmit={e=>{e.preventDefault();joinRoom()}}>
          <h2>加入游戏</h2>
          <input autoFocus aria-label="房间号或邀请链接" value={entry} autoComplete="off" spellCheck={false} onChange={e=>{enterCode(e.target.value);joinWarning("")}} placeholder="输入房间号或粘贴邀请链接"/>
          {joinError&&<p role="alert">{joinError}</p>}
          <button className="primary" disabled={!entry.trim()}>加入牌局</button>
        </form>}
      </div>:panel==="profile"&&snap?<Profile s={snap} cancel={()=>dialog.current?.close()} save={(n,a)=>{
        session.current?.profile(n,a);
        dialog.current?.close();
      }}/>:panel==="history"&&game?<PlayHistory summary={summary} g={game} names={snap.names} me={snap.me} close={()=>dialog.current?.close()}/>:panel==="rules"?<Rules/>:panel==="room"&&snap?<div className="waiting room-panel">
        <h2>房间</h2>{deadline}{invitation}<div className="actions">{copyLink}</div>
        <h3>候补 · {queue.length} / 2</h3>
        {!queue.length&&<p>好友可以用邀请链接申请接手电脑。</p>}
        {queue.map(q=><div key={q.id} className="room-line"><span>{q.name} · {q.approved!==undefined?"下局接手 "+snap.names[q.approved]:q.request!==undefined?"申请接手 "+snap.names[q.request]+"（累计 "+points(snap.totals?.[q.request]??0)+"）":"等待空位"}</span>
          {owner&&!expired&&q.request!==undefined&&[false,true].map(allow=><button key={String(allow)} onClick={()=>session.current?.manage("review",{id:q.id,seat:q.request,allow})}>{allow?"同意":"拒绝"}</button>)}</div>)}
      </div>:panel==="transfer"||panel==="dissolve"||panel==="renew"?<>
        <h2>{panel==="transfer"?"转让房主给 "+remove.name+"？":panel==="renew"?"更换邀请链接？":"解散房间？"}</h2>
        <button className="primary" onClick={()=>{session.current?.manage(panel,panel==="transfer"?remove:undefined);copy(false);dialog.current?.close();}}>确认{panel==="transfer"?"转让":panel==="renew"?"更换":"解散"}</button>
        <p>{panel==="transfer"?"转让后你将成为普通玩家。":panel==="renew"?"旧链接将失效，房间到期时间不变。":"所有人都会离桌，邀请链接立即失效。"}</p>
      </>:panel==="kick"?<>
        <h2>移出 {remove.name}？</h2>
        <button className="primary" aria-describedby="confirm-note" onClick={()=>{session.current?.manage("kick",remove);copy(false);dialog.current?.close();}}>确认移出</button>
        <p id="confirm-note">座位将释放。对方仍可用原链接加入，可另行更换链接。</p></>:panel==="exit"?<>
        <h2>要离开牌桌吗？</h2>
        <button className="primary" aria-describedby="confirm-note" onClick={exit}>确认离桌</button>
        <p id="confirm-note">{running?"电脑立即代打，10 分钟内可用此浏览器返回。":candidate?"离开后需重新候补。":snap?.presence?(owner?"在线好友将接任房主。无人在线时房间保留 10 分钟。":"离桌后座位将释放。"):"退出后无法恢复本次练习。"}</p></>:null}
    </dialog>
  </main>;
}
