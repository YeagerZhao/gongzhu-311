import {useEffect,useRef,useState,type ReactNode} from "react";
import {slots,targets,runeNames,skillNames,special,type Game,type RuneUse,type Move,type Loadout} from "./game";
import "./runes.css";

const hints=[
  "将未卖的特殊牌全部卖出，已有天牌、地牌不变。",
  "缩回自己卖出的一张牌。牌仍公开，恢复原值，可首轮出。",
  "猪、羊、变压器或全部红桃翻倍，可叠加，不揭示持有者。",
  "结算时累计分不高于 −900，每枚加 100 分。每局自动生效。",
  "红猪和普通猪都能续局。所有受罚者都同意才各用一枚，大齐优先。"
];
const paths=[
  "M7 25 27 5l8 8-20 20ZM21 24l12 12M9 12l-4-4m4 10H3m13-9V3",
  "M4 18 12 9h16l8 9-4 12H8ZM12 9l5 9-5 12m16-21-5 9 5 12M17 18h6M20 9V5",
  "M14 5 4 20l10 15 10-15ZM26 5 16 20l10 15 10-15Z",
  "M20 4 34 10v10q0 9-14 16Q6 29 6 20V10ZM20 13v13m-6-7h12",
  "M10 12h20l-2 18H12ZM16 12V7l4-3 4 3v5M8 12h24M9 30h22M20 30v6M20 16l-3 6 3 3 3-3Z"
];
function Sigil({id}:{id:number}){
  return <svg className={"sigil sigil-"+id} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[id]}/></svg>
}
export function Modes({advanced,change,edit,pending=false}:{advanced:boolean;pending?:boolean;change?:(v:boolean)=>void;edit:()=>void}){
  return <div className="modes">
    {change?<div role="group" aria-label="游戏模式" aria-busy={pending}>{[false,true].map(v=><button key={String(v)} disabled={pending} aria-pressed={advanced===v} onClick={()=>change(v)}>{v?"进阶模式":"普通模式"}</button>)}</div>:<b>{advanced?"进阶模式":"普通模式"}</b>}
    {advanced&&<button className="load-runes" disabled={pending} onClick={edit}><Sigil id={2}/>配符文</button>}
  </div>
}
export function LoadoutEditor({initial,save}:{initial:Loadout;save:(kit:Loadout)=>void}){
  const [items,set]=useState(initial.items),[overload,toggle]=useState(initial.overload);
  const [extra,requestExtra]=useState<number|null>(null);
  const used=slots(items),cap=overload?9:7;
  if(extra!==null)return <div className="kit-editor overload-prompt">
    <h2>开启超载？</h2>
    <p>装配「{runeNames[extra]}」需要 {slots([...items,extra])} 槽。开启后可用 9 槽，头像会显示火焰。</p>
    <strong>本场每局得分和失分都会翻倍</strong>
    <div className="actions"><button onClick={()=>requestExtra(null)}>取消</button>
      <button className="primary" onClick={()=>{toggle(true);set([...items,extra]);requestExtra(null)}}>超载并装配</button></div>
  </div>;
  return <div className="kit-editor"><h2>装配符文</h2>
    <div className="slot-meter" data-hot={overload}>{Array.from({length:cap},(_,i)=><i key={i} data-used={i<used}/>)}<b>{used} / {cap} 槽</b></div>
    <label><input type="checkbox" checked={overload} onChange={()=>toggle(!overload)}/>超载 · 多 2 槽，每局得分和失分都翻倍</label>
    <small className="kit-cap" role="status">{used>cap?"超出 "+(used-cap)+" 槽，请卸下符文或重新开启超载。":used>=8?"上限 9 槽，再装配请先卸下符文。":!overload&&used>=5?"点 ＋ 可确认超载，最多装到 9 槽。":"本场配置开局后锁定，除保护外每枚仅用一次。"}</small>
    {runeNames.map((name,id)=>{
      const count=items.filter(x=>x===id).length,cost=id?2:3;
      return <div className="rune-row" key={id}><Sigil id={id}/><div><b>{name}</b> · {skillNames[id]} <em>{cost} 槽</em><small>{hints[id]}</small></div>
        <button aria-label={"卸下"+name} disabled={!count} onClick={()=>set(items.filter((_,i)=>i!==items.lastIndexOf(id)))}>−</button>
        {count}<button aria-label={"装配"+name} disabled={used+cost>9} onClick={()=>used+cost>cap?requestExtra(id):set([...items,id])}>＋</button></div>
    })}
    <small>开局后公开装配和已生效的技能。</small>
    <button className="primary" disabled={used>cap} onClick={()=>save({items,overload})}>保存配置</button>
  </div>
}
export function Equipped({kit,details=false}:{kit:Loadout&{spent:number[]};details?:boolean}){
  const ids=Array.from(new Set(kit.items));
  if(!ids.length)return details?<p className="rune-details">未装配符文</p>:null;
  return <span className={details?"rune-details":"rune-strip"}>{ids.map(id=>{
    const n=kit.items.filter(x=>x===id).length;
    const used=kit.spent.filter(j=>kit.items[j]===id).length;
    const name=runeNames[id]+(n>1?" ×"+n:"");
    const state=id===3?"被动":used===n?"已用完":used?"剩 "+(n-used)+" 枚":"可用";
    return <span key={id} data-used={used===n} aria-label={name+" · "+skillNames[id]+" · "+state}>
      {!details&&used>0&&used<n?<>{Array.from({length:n},(_,j)=><span key={j} data-used={j<used}><Sigil id={id}/></span>)}</>:<Sigil id={id}/>}
      {details?<span><b>{name}</b> · {skillNames[id]} · {state}<small>{hints[id]}</small></span>:n>1&&(!used||used===n)?<sup>{n}</sup>:null}
    </span>
  })}</span>
}
type ActivityProps={g:Game;names:string[]};
function effectName(g:Game,u:RuneUse){
  if(u.id===3)return "膨胀神劵 · 保护 +"+g.magic!.shield[u.seat];
  if(u.id===4)return "苟一把 · 续一局";
  if(u.id===1)return "缩回 "+u.card;
  if(u.id===2)return "翻倍 "+(u.card==="♥A"?"红桃":u.card);
  return "强制卖";
}
export function RuneNotice({g,names,avatar}:ActivityProps&{avatar:(seat:number)=>ReactNode}){
  const uses=g.magic!.uses;
  const bar=useRef<HTMLDivElement>(null);
  const [active,select]=useState<{seat:number;id:number;x:number}|null>(null);
  useEffect(()=>{
    if(!active)return;
    const outside=(e:PointerEvent)=>{if(!bar.current?.contains(e.target as Node))select(null)};
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")select(null)};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("keydown",escape);
    };
  },[active]);
  const selected=active?uses.filter(u=>u.seat===active.seat&&u.id===active.id):[];
  const cards=selected.map(u=>u.card).filter((c):c is string=>!!c);
  return <div className="rune-notice" ref={bar} role="group" aria-label="本局技能">
    <div className="rune-line" onScroll={()=>select(null)}>
      {Array.from(new Set(uses.map(u=>u.seat))).map(seat=>{
        const mine=uses.filter(u=>u.seat===seat);
        return <div className="rune-player" key={seat}>
          {avatar(seat)}<b>{names[seat]}</b>
          {Array.from(new Set(mine.map(u=>u.id))).map(id=>{
            const count=mine.filter(u=>u.id===id).length;
            const pressed=active?.seat===seat&&active.id===id;
            return <button key={id} aria-label={names[seat]+" · "+skillNames[id]+(count>1?" ×"+count:"")} aria-expanded={pressed}
              onClick={e=>{
                const box=e.currentTarget.getBoundingClientRect();
                select(pressed?null:{seat,id,x:box.left+box.width/2-bar.current!.getBoundingClientRect().left});
              }}>
              <Sigil id={id}/>{count>1&&<sup>{count}</sup>}
            </button>;
          })}
        </div>;
      })}
    </div>
    {active&&<div className="rune-info" role="status" style={{left:"clamp(min(50%, 124px), "+active.x+"px, max(50%, 100% - 124px))"}}>
      <strong><Sigil id={active.id}/>{names[active.seat]} · {skillNames[active.id]}</strong>
      {cards.length>0&&<div>{Array.from(new Set(cards)).map(c=>{
        const n=cards.filter(card=>card===c).length;
        return <span key={c} className={/[♥♦]/.test(c)?"warm-suit":""}>{c==="♥A"&&active.id===2?"全部红桃":c}{active.id===2?" ×"+2**n:""}</span>
      })}</div>}
      {runeNames[active.id]} · {hints[active.id]}
    </div>}
  </div>;
}
export function RuneBag({g,me,names}:ActivityProps&{me:number}){
  const magic=g.magic!,kit=magic.kits[me];
  return <div className="kit-editor">
    <h2>本局技能</h2>
    {magic.uses?.length?<div className="rune-log">{magic.uses.map((u,i)=>
      <div key={i}><Sigil id={u.id}/><b>{names[u.seat]}{me===u.seat?"（我）":""}</b><span>{effectName(g,u)}</span></div>)}</div>
    :!magic.events.length&&<p>本局还没有技能生效</p>}
    {magic.events.length>0&&<p>本局效果 · {magic.events.join("　")}</p>}
    <h2>我的符文</h2>
    <p>{kit.overload?"超载 · 本局得分和失分翻倍":"普通装配"} · {slots(kit.items)} / {kit.overload?9:7} 槽</p>
    {kit.items.map((id,j)=><div key={j} className="rune-row" data-used={kit.spent.includes(j)}><Sigil id={id}/><div><b>{runeNames[id]}</b> · {skillNames[id]}<small>{hints[id]}</small></div><span>{kit.spent.includes(j)?"已用":id===3?"被动":"可用"}</span></div>)}
    {!kit.items.length&&<p>未装配符文</p>}
  </div>
}
export function SkillStep({g,me,send,children,names}:ActivityProps&{me:number;children:ReactNode;send:(m:Move)=>void}){
  const kit=g.magic!.kits[me];
  const empty=kit.items.map(()=>""),[picks,set]=useState(empty),[now,tick]=useState(Date.now);
  useEffect(()=>{const t=setInterval(()=>tick(Date.now()),200);return ()=>clearInterval(t)},[]);
  const left=Math.max(0,Math.ceil((g.deadline-now)/1000));
  const preview=g.phase==="公布",first=g.phase==="强制卖",save=g.phase==="续局",done=g.ready[me];
  const [sent,markSent]=useState<Game|null>(null);
  const submit=(list:string[])=>{
    if(sent===g)return;
    markSent(g);
    send({action:"skill",step:g.phase,picks:list});
  };
  const one=kit.items.findIndex((_,j)=>targets(g,me,j).length);
  const sold=Object.keys(g.sales).length;
  const forced=g.magic!.uses?.filter(u=>u.id===0).map(u=>names[u.seat])??[];
  const forceNote=forced.length?forced.join("、")+" 使用了强制卖":"";
  const title=save?"苟一把":preview?"卖牌结果":first?"强制卖":"缩回与翻倍";
  const hint=save?"累计 "+g.totals[me]+" 分 · 所有受罚者同意才续一局"
    :preview?(sold?"已卖 "+sold+" 张":"本局无人卖牌")
    :first?"使用后，剩余 "+(4-sold)+" 张全部卖出"
    :forceNote||"每枚符文选一张，再点取消";
  return <div className="skill-step">
    <h2>{title} <small>{left} 秒</small></h2>
    {children}
    {preview?<div className="skill-status" role="status">{hint}</div>
    :done||sent===g?<p>{forceNote&&<>{forceNote}<br/></>}{done?"等待其他玩家选择":"正在提交…"}</p>:<>
      <div className="skill-status" role="status">{hint}</div>
      {save&&<Sigil id={4}/>}
      <div className="skill-commands">
        {!save&&!first&&kit.items.map((id,j)=>{
          const options=targets(g,me,j);
          if(!options.length)return null;
          return <div key={j} className="skill-choice"><Sigil id={id}/>{skillNames[id]}
            {options.map(c=><button key={c} className={/[♥♦]/.test(c)?"warm-suit":""} aria-pressed={picks[j]===c} disabled={id===1&&picks.some((x,k)=>k!==j&&kit.items[k]===1&&x===c)}
              onClick={()=>set(picks.map((x,k)=>k===j?(x===c?"":c):x))}>{id===2&&c===special[3]?"红桃":c}</button>)}</div>
        })}
        <div className="actions">
          <button disabled={!left} onClick={()=>submit(empty)}>{save?"不续局":"跳过"}</button>
          <button className="primary" disabled={!left||(!(first||save)&&!picks.some(Boolean))}
            onClick={()=>submit(first||save?empty.map((_,j)=>j===one?"yes":""):picks)}>{save?"续一局":first?"使用":"确认使用"}</button>
        </div>
      </div>
    </>}
  </div>
}
export function RuneFlash({g,names}:ActivityProps){
  const uses=g.magic?.uses?.filter(u=>u.id>=3);
  if(!uses?.length)return null;
  const players=Array.from(new Set(uses.map(u=>u.seat)));
  return <div className="rune-flash" role="status">{players.map(i=>{
    const actions=uses.filter(u=>u.seat===i).map(u=>effectName(g,u));
    return <span key={i}><b>{names[i]}</b>{Array.from(new Set(actions)).map(a=>{
      const count=actions.filter(x=>x===a).length;
      return a+(count>1?"（"+count+"次）":"");
    }).join(" · ")}</span>
  })}</div>
}
