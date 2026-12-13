"use client";

import { useEffect, useRef, useState } from "react";
import { legal, liveScore, options, rank, seats, sortHand, saleSeconds, turnSeconds, type Game, type Sale } from "./game";
import { icons, room, type Snapshot } from "./room";
import { Court } from "./Court";

const points=(n:number)=>n>0?"+"+n:String(n);
const red=(c:string)=>c[0]==="♥"||c[0]==="♦";
const suitNames:Record<string,string>={"♠":"黑桃","♥":"红桃","♦":"方块","♣":"梅花"};
const dirs=["self","right","top","left"];
const pips=[
  [],[],[1,13],[1,7,13],[0,2,12,14],[0,2,7,12,14],[0,2,6,8,12,14],
  [0,2,4,6,8,12,14],[0,2,4,6,8,10,12,14],[0,2,3,5,7,9,11,12,14],[0,2,3,5,6,8,9,11,12,14]
];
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
function Ornament(){
  return <svg className="ornament" viewBox="0 0 280 28" aria-hidden="true">
    <path d="M0 14H100L113 6L126 14L113 22L100 14M280 14H180L167 6L154 14L167 22L180 14" stroke="currentColor" fill="none"/>
    <path d="M140 2L150 14L140 26L130 14Z M110 14l3-3 3 3-3 3Z M164 14l3-3 3 3-3 3Z" fill="currentColor"/>
  </svg>;
}
function Mark({c,sale}:{c:string;sale?:Sale}) {
  return <span className={"chip"+(red(c)?" red":"")} data-tier={sale?.type}>{c}</span>;
}
function effect(c:string,factor:number) {
  if(c==="♠Q") return points(-100*factor);
  if(c==="♦J") return points(100*factor);
  return "×"+(c==="♣10"?2*factor:factor);
}
function SaleBadge({c,sale}:{c:string;sale:Sale}) {
  const value=effect(c,sale.factor);
  return <span className="sale" data-tier={sale.type} title={c==="♥A"?"全部红桃 "+value:undefined}>
    <span className={red(c)?"red":""}>{c}</span><strong>{value}</strong>
  </span>;
}
function Card({c,tier}:{c:string;tier?:Sale["type"]}) {
  const value=rank(c);
  const corner=<b>{c.slice(1)}<span>{c[0]}</span></b>;
  const portrait=["♠Q","♦J"].includes(c);
  return <span className={"card"+(red(c)?" red":"")} data-tier={tier}>
    {corner}
    {portrait?<svg viewBox="-54 -109 108 218" className="court" aria-hidden="true">
      <use href={"/gongzhu.svg#"+(c==="♠Q"?"queen":"jack")}/>
    </svg>:pips[value]?<span className="pips">{pips[value].map(n=><i key={n} style={{gridArea:(Math.floor(n/3)+1)+" / "+(n%3+1),transform:n>7?"rotate(180deg)":""}}>{c[0]}</i>)}</span>
      :<Court card={c}/>}
    {corner}
  </span>;
}
function TurnClock({deadline}:{deadline:number}){
  const [seconds,setSeconds]=useState(turnSeconds);
  useEffect(()=>{
    const update=()=>setSeconds(Math.max(0,Math.min(turnSeconds,Math.ceil((deadline-Date.now())/1000))));
    update();
    const timer=setInterval(update,200);
    return ()=>clearInterval(timer);
  },[deadline]);
  return <span className={"turn-clock"+(seconds<=10?" urgent":"")} title="到时由电脑代出本手">
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="10" cy="10" r="8"/><path d="M10 5v5l4 2"/>
    </svg>{seconds} 秒
  </span>;
}
function Rules(){
  return <div className="rules">
    <h2>311 宿舍规则</h2>
    <p>四人逆时针，每人 13 张，无大小王。首局拿到 ♠2 的人先出，首张可自由选。之后每局由上一局吃猪的人先出。</p>
    <h3>好友开房</h3>
    <p>房主复制链接给好友，链接有效期 5 小时。玩家入座后点准备，房主等所有人准备好再开局。发牌前房主可移出玩家并更换链接。房主离开会散桌，其他人中途离开由电脑接管。每局结束后重新准备。</p>
    <h3>先卖牌</h3>
    <p><span className="chip" data-tier="天">金色</span> 表示天牌，<span className="chip" data-tier="地">紫色</span> 表示地牌。姓名下的数字表示卖牌后的分值或倍数，实际得分由收牌者获得。</p>
    <p>单人练习中，电脑有牌就卖。你没有可卖的牌时自动跳过。天牌、地牌直接点「卖出」或「不卖」，无需选中手牌。好友房四家同步倒计时。</p>
    <p>第一张天牌有 {saleSeconds.天} 秒，最后一张地牌有 {saleSeconds.地} 秒。超时默认不卖，卖出按 4 倍计算。发完可再卖未卖过的特殊牌，普通卖按 2 倍。选中即可，倒计时结束自动提交。三张已卖，剩下一张强制按 2 倍卖出。</p>
    <table><thead><tr><th>特殊牌</th><th>原值</th><th>普通卖</th><th>天 / 地</th></tr></thead>
    <tbody>{[["♠Q 猪","−100","−200","−400"],["♦J 羊","+100","+200","+400"],["♣10 变压器","×2","×4","×8"],["♥A 全部红桃","×1","×2","×4"]].map(line=><tr key={line[0]}>{line.map((t,i)=><td key={t}>{i===0?<><Mark c={t.split(" ")[0]}/>{t.split(" ")[1]}</>:t}</td>)}</tr>)}</tbody></table>
    <h3>跟牌与垫牌</h3>
    <p>每次轮到真人出牌有 {turnSeconds} 秒，最后 10 秒提醒。查看玩法和计分区时仍会计时。超时按电脑策略代出一张，下一手继续自己操作。</p>
    <p>有首家花色必须跟，缺门可垫任意牌。卖出的牌在该花色首次领出的一墩不能出，除非手里只剩这一张该花色，垫牌不受限。同花色 A 最大、2 最小，最大者收分牌并领下一墩。</p>
    <p>例如卖了 <Mark c="♠Q"/>，第一次领黑桃时手里还有 <Mark c="♠6"/> 就不能出 <Mark c="♠Q"/>。如果领的是梅花而你没有梅花，可以直接垫出这张卖牌。</p>
    <h3>13 墩后结算</h3>
    <p>每墩四张出齐时立即更新本局和总分。空变、全红与变压器会改变已有分牌的价值，猪头线只在第 13 墩后判定。</p>
    <p>红桃 2–4 为 0，5–10 各 −10，J、Q、K、A 依次 −20、−30、−40、−50。收齐 13 张红桃为全红，红桃转正。谁吃到谁计分，猪、羊、红桃相加，再乘自己吃到的变压器倍数。</p>
    <p>只收到变压器是空变，原值 +50，普通卖 +100，天地卖 +200。吃到零分红桃也不算空变。</p>
    <p>收齐全部 16 张分牌为大齐。累计 ≤ −1000 分者为猪头。每局同时判定四家，有人达成任一条件就结束整场。</p>
  </div>;
}
function Ledger({g,names}:{g:Game;names:string[]}) {
  return <><h2>第 {g.round} 局 · 公开计分区</h2>
    {seats.map(i=>{
      const {round,total,tag}=liveScore(g,i);
      return <div className="ledger" key={i}><strong>{names[i]}　总分 {points(total)}　 本局 {points(round)} {tag}</strong>
        <div>{sortHand(g.pile[i]).map(c=><Mark c={c} sale={g.sales[c]} key={c}/>)}{!g.pile[i].length&&"暂无分牌"}</div>
      </div>;
    })}
    <h3>公开卖牌</h3>
    {Object.entries(g.sales).map(([c,s])=><p key={c}>{names[s.owner]}　<SaleBadge c={c} sale={s}/> {c==="♥A"&&"全部红桃"}</p>)}{!Object.keys(g.sales).length&&"暂无卖牌"}
    {!!g.last.length&&<><h3>上一墩 · 按出牌顺序</h3>{g.last.map(p=><span key={p.seat}>{names[p.seat]}{p.auto&&"（超时代出）"} <Mark c={p.card} sale={g.sales[p.card]}/>　</span>)}</>}
  </>;
}
function PigAward({total}:{total:number}) {
  const [visible,setVisible]=useState(true);
  useEffect(()=>{
    const timer=setTimeout(()=>setVisible(false),3600);
    return ()=>clearTimeout(timer);
  },[]);
  if(!visible)return null;
  return <button className="pig-award" aria-label="关闭猪头动画" onClick={()=>setVisible(false)}>
    <span className="pig-medal">
      <svg viewBox="-100 -108 200 200" aria-hidden="true">
        <circle cy="-8" r="77" fill="#89382c" stroke="#f7ce73" strokeWidth="4"/>
        <circle cy="-8" r="70" fill="none" stroke="#f7ce73" strokeWidth="2" strokeDasharray="2 5"/>
        <g className="crowned"><use href="/gongzhu.svg#pig" transform="scale(1.38)"/></g>
        <g className="stars">{[[-78,-68],[77,-60],[-82,38],[76,50],[12,-97]].map(([x,y])=>
          <use key={x} href="/gongzhu.svg#spark" x={x} y={y}/>)}</g>
      </svg>
      <span>本场猪头</span><small>累计 {total} 分</small>
    </span>
  </button>;
}
function Ready({s,session}:{s:Snapshot;session:ReturnType<typeof room>}) {
  const waiting=s.names.filter((_,i)=>!s.bots[i]&&!s.prepared[i]);
  const empty=s.bots.filter(Boolean).length;
  if(s.me) return <button className="primary" onClick={()=>session.send({action:"ready"})}>{s.prepared[s.me]?"取消准备":"准备"}</button>;
  return <button className="primary" disabled={!!waiting.length} onClick={session.start}>
    {waiting.length?"等待 "+waiting.length+" 人准备":s.game?s.game.over?"再来一场":"下一局":empty?"补 "+empty+" 位电脑并开局":"开始发牌"}</button>;
}
function TableGame({s,session,ledger}:{s:Snapshot;session:ReturnType<typeof room>;ledger:()=>void}) {
  const {names,me,bots}=s;
  const g=s.game!;
  const [choice,select]=useState({trick:-1,card:""});
  const pick=choice.trick===g.count?choice.card:"";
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
  const quickSale=(g.phase==="天"||g.phase==="地")&&available.length>0&&!g.ready[me];
  const mine=g.phase==="出牌"&&g.turn===me;
  const playable=mine?legal(g):[];
  const cards=g.hands[me];
  const hand=g.phase==="发牌"?cards:sortHand(cards);
  const suit=g.trick[0]?.card[0];
  const blocked=mine?cards.filter(c=>g.sales[c]&&!g.led.includes(c[0])&&(!suit||c[0]===suit)&&!playable.includes(c)):[];
  const hint=mine?(suit?(cards.some(c=>c[0]===suit)?<>请跟 <Mark c={suit}/></>:"缺门，可垫任意牌"):"你先出牌"):g.phase==="收牌"?names[g.turn]+" 收下这墩":names[g.turn]+" 出牌";
  if(g.phase==="结算") return <section className="result">
    {g.over&&g.totals[me]<=-1000&&<PigAward total={g.totals[me]}/>}
    <h1>{g.over?"整场结束":"第 "+g.round+" 局结算"}</h1><Ornament/>
    <table><thead><tr><th>玩家</th><th>本局</th><th>累计</th></tr></thead><tbody>
      {g.results.map((r,i)=><tr key={i}><td>{names[i]} {s.prepared[i]&&i!==0&&"已准备"} {r.tag} {g.totals[i]<=-1000&&"猪头"}
        <small>{r.tag==="空变"?"空变奖励":"（"+[r.red,r.pig,r.sheep].map((n,j)=>j&&n<0?" − "+(-n):j?" + "+n:n).join("")+"）× "+r.multiplier}</small></td>
        <td>{points(r.points)}</td><td>{points(g.totals[i])}</td></tr>)}</tbody></table>
    <p>红桃、猪、羊合计后乘变压器</p>
    <Ready s={s} session={session}/>
  </section>;
  return <section className="board">
    <div className="field">
      <div className="stamp"><span>第 {g.round} 局</span> <span>{g.count+1} / 13 墩</span></div>
      {g.phase==="出牌"&&!bots[g.turn]&&<TurnClock deadline={g.deadline} key={g.deadline}/>}
      {seats.map(i=>{
        const pos=dirs[(i-me+4)%4];
        const {round,total}=liveScore(g,i);
        const sold=Object.entries(g.sales).filter(([,x])=>x.owner===i);
        return <button onClick={ledger} className={"player "+pos+(i===g.turn?" active":"")} key={i}>
          <Seal seat={s.avatars[i]}/><b>{names[i]}{i===me?" · 我":bots[i]?" · 电脑":""}</b>
          <span className="score-total" key={total} aria-live="polite">总分 {points(total)}</span>
          <span className="score-round">本局 {points(round)} · {g.pile[i].length} 张</span>
          {!!sold.length&&<span className="sold">{sold.map(([c,v])=><SaleBadge key={c} c={c} sale={v}/>)}</span>}
        </button>;
      })}
      <div className="arena">{timed?<div className="auction">
        <h2 data-tier={g.phase}>{g.phase==="发牌"?"正在发牌":g.phase==="卖"?"普通卖牌 · ×2":g.phase+"牌 · ×4"}</h2>
        {selling&&<><div className="clock"><progress max={duration} value={left}/> {Math.ceil(left/1000)} 秒</div>
        <p>{g.ready[me]?(g.pending[me].length?"已确认卖出":"已确认不卖"):!available.length?"没有可卖的牌":available.map(c=><Mark key={c} c={c}/>)}</p>
        {!!available.length&&!g.ready[me]&&<p>{quickSale?"直接点下方按钮，超时不卖":g.pending[me].length?<>已选 {g.pending[me].map(c=><Mark key={c} c={c}/>)}，再点取消</>:"点选要卖的牌，超时提交"}</p>}</>}
      </div>:<div className="trick">{g.trick.map(p=><div key={p.card} className={"played "+dirs[(p.seat-me+4)%4]}><Card c={p.card} tier={g.sales[p.card]?.type}/>{p.auto&&<span className="autoplay">超时代出</span>}</div>)}{!g.trick.length&&<div className="watermark"><Ornament/>311<Ornament/></div>}</div>}</div>
    </div>
    <div className="controls" aria-live="polite">
      {!timed&&<><span>{blocked.length?<>{suit?suitNames[suit]+"首次领出，暂不能出":"你先出，不能首领 "}{blocked.map(c=><Mark c={c} key={c}/>)}</>:hint}</span><button className="primary" disabled={!playable.includes(pick)} onClick={()=>{session.send({action:"play",card:pick});select({trick:-1,card:""})}}>出牌 {mine&&pick&&<span className={red(pick)?"red":""}>{pick}</span>}</button></>}
      {g.phase==="卖"&&!g.ready[me]&&<button className="primary" onClick={()=>session.send({action:"ready"})}>{g.pending[me].length?"确认卖牌":"不卖"}</button>}
      {quickSale&&<>
        <button onClick={()=>session.send({action:"ready"})}>不卖</button>
        <button className="primary" onClick={()=>session.send({action:"sell",card:available[0]})}>卖出</button>
      </>}
      {!quickSale&&g.phase!=="卖"&&timed&&<span>{g.phase==="发牌"?"每人 13 张":"四家同步倒计时"}</span>}
    </div>
    <div className="hand" aria-label="我的手牌">
      {[hand.slice(0,7),hand.slice(7)].map((row,n)=><div key={n}>{row.map(c=>{
        const enabled=selling?g.phase==="卖"&&!g.ready[me]&&available.includes(c):playable.includes(c);
        const selected=mine?pick===c:g.phase==="卖"&&g.pending[me].includes(c);
        const offer=available.includes(c)&&(!g.ready[me]||g.pending[me].includes(c));
        const tier=g.sales[c]?.type??(offer&&(g.phase==="天"||g.phase==="地")?g.phase:undefined);
        return <button key={c} aria-label={c} aria-pressed={selected} disabled={!enabled}
          className={(selected?"selected ":"")+(enabled?"enabled ":"")+((mine||selling&&available.length)&&!enabled&&!offer?"dim":"")}
          onClick={()=>selling?session.send({action:"sell",card:c}):select({trick:g.count,card:selected?"":c})}>
          <Card c={c} tier={tier}/>
        </button>;
      })}</div>)}
    </div>
  </section>;
}

export default function Table() {
  const [snap,set]=useState<Snapshot|null>(null);
  const [busy,wait]=useState(false);
  const [invite,setInvite]=useState("");
  const [avatar,setAvatar]=useState(0);
  const [name,nickname]=useState("");
  const [copied,copy]=useState(false);
  const [expired,mark]=useState(false);
  const expires=snap?.game?0:snap?.expires;
  useEffect(()=>{
    mark(false);
    if(!expires)return;
    const timer=setTimeout(()=>mark(true),Math.max(0,expires-Date.now()));
    return ()=>clearTimeout(timer);
  },[expires]);
  const [remove,choose]=useState({seat:0,name:""});
  const [panel,show]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const session=useRef<ReturnType<typeof room>|null>(null);
  useEffect(()=>{
    const id=location.hash.slice(1);
    if(/^[a-z0-9-]{20,64}\.[a-z0-9-]{36}$/i.test(id)) setInvite(id);
    return ()=>session.current?.stop();
  },[]);
  function launch(online:boolean){
    wait(true);
    session.current=room(name.trim(),avatar,invite,online,s=>{wait(false);set(s);});
  }
  function open(key:string){show(key);dialog.current?.showModal();}
  function exit(){
    session.current?.stop();
    session.current=null;
    set(null);wait(false);copy(false);setInvite("");
    history.replaceState(null,"",location.pathname);
    dialog.current?.close();
  }
  const game=snap?.game;
  const home=!snap&&!busy;
  return <main className="gz">
    <div className="suits" aria-hidden="true">{["♠","♥","♣","♦"].map(s=><i key={s}>{s}</i>)}</div>
    <header>{home?<a href="https://www.yeagerzhao.com/zh/product">‹　我的项目</a>:<button onClick={()=>game||snap?.link||snap?.me?open("exit"):exit()}>‹　离桌</button>}
      {!home&&<strong>311 宿舍拱猪</strong>}
      <nav>{game&&<button onClick={()=>open("ledger")}>计分区</button>}<button onClick={()=>open("rules")}>玩法</button></nav>
    </header>
    {home&&<section className="lobby">
      <div className="art" role="img" aria-label="猪、羊、红桃和变压器四张特殊牌"/>
      <h1><span>311</span> 宿舍拱猪</h1><Ornament/>
      <p>四人一桌，累计 −1000 分就成猪头。</p>
      <div className="avatars" role="group" aria-label="选择头像">
        {icons.map((title,i)=><button key={title} title={title} aria-label={title} aria-pressed={i===avatar} onClick={()=>setAvatar(i)}><Seal seat={i}/></button>)}
      </div>
      <input aria-label="昵称" placeholder="你的昵称（选填）" maxLength={8} value={name} onChange={e=>nickname(e.target.value)}/>
      <div className="actions">{invite?<><button className="primary" onClick={()=>launch(true)}>加入好友的牌桌</button><button onClick={exit}>返回大厅</button></>:<>
        <button className="primary" onClick={()=>launch(false)}>单人练习</button><button onClick={()=>launch(true)}>好友开房</button></>}</div>
    </section>}
    {busy&&<p>正在连接牌桌…</p>}
    {snap?.error&&<section><p>{snap.error}</p><button onClick={exit}>返回大厅</button></section>}
    {snap&&!snap.error&&!game&&<section className="waiting">
      <h1>好友牌桌</h1><Ornament/>
      <p>{snap.me?"入座后点击准备，等待房主发牌。":"将邀请链接发给好友，开局后空位由电脑补齐。"}</p>
      <div className="chairs">{snap.names.map((n,i)=><span key={i}>{n?<Seal seat={snap.avatars[i]}/>:<span className="empty-seat" aria-hidden="true">＋</span>}{n||"空位"}{i===snap.me?" · 我":""}<small>{i===0?"房主":!n?"等待加入":snap.prepared[i]?"已准备":"未准备"}</small>
        {!snap.me&&i>0&&n&&<button onClick={()=>{choose({seat:i,name:n});open("kick");}}>移出</button>}</span>)}</div>
      {!snap.me&&<div className="validity">{expired?"邀请已过期，已入座玩家不受影响":"链接有效 5 小时 · "+new Date(snap.expires).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false})+" 失效"}</div>}
      {!snap.me&&!expired&&<input readOnly aria-label="邀请链接" onFocus={e=>e.target.select()} value={snap.link}/>}
      <div className="actions">{!snap.me&&expired&&<button onClick={()=>{session.current?.refresh();copy(false);}}>生成新链接</button>}
      {!snap.me&&!expired&&<button onClick={async()=>{try{await navigator.clipboard.writeText(snap.link);copy(true);}catch{document.querySelector("input")?.select();}}}>{copied?"已复制":"复制邀请链接"}</button>}
      {session.current&&<Ready s={snap} session={session.current}/>}</div>
      <p>{snap.me?"等待房主发牌。":"请保持本页在前台，房主离桌会结束房间。"}</p>
    </section>}
    {game&&session.current&&<TableGame s={snap} session={session.current} ledger={()=>open("ledger")}/>}
    <dialog ref={dialog} onClose={()=>show("")}>
      <button className="close" aria-label="关闭" onClick={()=>dialog.current?.close()}>×</button>
      {panel&&game?.phase==="出牌"&&game.turn===snap?.me&&<div className="clock-notice">轮到你了 <TurnClock deadline={game.deadline}/></div>}
      {panel==="rules"?<Rules/>:panel==="ledger"&&game?<Ledger g={game} names={snap.names}/>:panel==="kick"?<>
        <h2>移出 {remove.name}？</h2><p>旧邀请链接将失效，已入座的其他人不受影响。请复制新链接邀请好友。</p>
        <button className="primary" onClick={()=>{session.current?.kick(remove.seat,remove.name);copy(false);dialog.current?.close();}}>确认移出</button></>:panel==="exit"?<>
        <h2>要离开牌桌吗？</h2><p>{snap?.link&&!snap.me?"你是房主，离开会结束所有人的对局。":"离开后无法恢复本次对局。"}</p>
        <button className="primary" onClick={exit}>确认离桌</button></>:null}
    </dialog>
  </main>;
}
