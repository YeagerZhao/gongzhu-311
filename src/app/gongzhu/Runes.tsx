import {useEffect,useState} from "react";
import {slots,targets,runeNames,skillNames,special,type Game,type Move,type Loadout} from "./game";
import "./runes.css";

const hints=[
  "将未卖的特殊牌全部卖出，已有天牌、地牌不变。",
  "缩回自己卖出的一张牌。牌仍公开，恢复原值，可首轮出。",
  "猪、羊、变压器或全部红桃翻倍，可叠加，不揭示持有者。",
  "结算时累计分不高于 −900，每枚加 100 分。每局自动生效。",
  "达到 −1000 时可续一局。所有出局者都要同意，红猪或大齐优先。"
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
  const used=slots(items),cap=overload?9:7;
  return <div className="kit-editor"><h2>装配符文</h2>
    <div className="slot-meter" data-hot={overload}>{Array.from({length:cap},(_,i)=><i key={i} data-used={i<used}/>)}<b>{used} / {cap} 槽</b></div>
    <label><input type="checkbox" checked={overload} onChange={()=>toggle(!overload)}/>超载 · 多 2 槽，每局得分和失分都翻倍</label>
    {runeNames.map((name,id)=>{
      const count=items.filter(x=>x===id).length,cost=id?2:3;
      return <div className="rune-row" key={id}><Sigil id={id}/><div><b>{name}</b> · {skillNames[id]} <em>{cost} 槽</em><small>{hints[id]}</small></div>
        <button aria-label={"卸下"+name} disabled={!count} onClick={()=>set(items.filter((_,i)=>i!==items.lastIndexOf(id)))}>−</button>
        {count}<button aria-label={"装配"+name} disabled={used+cost>cap} onClick={()=>set([...items,id])}>＋</button></div>
    })}
    <small>{used>cap?"请先卸下多出的符文":"整场锁定配置。除保护外，每枚仅用一次。只有超载标识公开。"}</small>
    <button className="primary" disabled={used>cap} onClick={()=>save({items,overload})}>保存配置</button>
  </div>
}
export function RuneBag({g,me}:{g:Game;me:number}){
  const magic=g.magic!,kit=magic.kits[me];
  return <div className="kit-editor"><h2>我的符文</h2>
    <p>{kit.overload?"超载 · 本局得分和失分翻倍":"普通装配"} · {slots(kit.items)} / {kit.overload?9:7} 槽</p>
    {kit.items.map((id,j)=><div key={j} className="rune-row" data-used={kit.spent.includes(j)}><Sigil id={id}/><div><b>{runeNames[id]}</b> · {skillNames[id]}<small>{hints[id]}</small></div><span>{kit.spent.includes(j)?"已用":id===3?"被动":"可用"}</span></div>)}
    {!kit.items.length&&<p>未装配符文</p>}
    {magic.events.length>0&&<p>本局效果 · {magic.events.join("　")}</p>}
  </div>
}
export function SkillStep({g,me,send,names}:{g:Game;me:number;names:string[];send:(m:Move)=>void}){
  const kit=g.magic!.kits[me];
  const empty=kit.items.map(()=>""),[picks,set]=useState(empty),[now,tick]=useState(Date.now);
  useEffect(()=>{const t=setInterval(()=>tick(Date.now()),200);return ()=>clearInterval(t)},[]);
  const left=Math.max(0,Math.ceil((g.deadline-now)/1000));
  const first=g.phase==="强制卖",save=g.phase==="续局",done=g.ready[me];
  const [sent,markSent]=useState<Game|null>(null);
  const submit=(list:string[])=>{
    if(sent===g)return;
    markSent(g);
    send({action:"skill",step:g.phase,picks:list});
  };
  const one=kit.items.findIndex((_,j)=>targets(g,me,j).length);
  return <div className="skill-step">
    <h2>{save?"苟一把":first?"技能阶段 · 强制卖":"技能阶段 · 缩回与翻倍"} <small>{left} 秒</small></h2>
    <div className="skill-status">{save?"累计 "+g.totals[me]+" 分 · 所有出局者同意才续一局":first?"一枚符文卖出所有未卖的特殊牌":g.magic!.events.includes("强制卖")?"强制卖已生效，可缩回自己的牌":"每枚选一个目标，再点可取消"}</div>
    {!save&&<div className="revealed">{Object.entries(g.sales).map(([c,v])=><span key={c} className={/[♥♦]/.test(c)?"warm-suit":""}>{c} · {v.owner===me?"你":names[v.owner]} ×{v.factor}</span>)}</div>}
    {done||sent===g?<p>{done?"等待其他玩家选择":"正在提交…"}</p>:<>
      {first||save?<Sigil id={save?4:0}/>:kit.items.map((id,j)=>{
        const options=targets(g,me,j);
        if(!options.length)return null;
        return <div key={j} className="skill-choice"><Sigil id={id}/>{skillNames[id]}
          {options.map(c=><button key={c} className={/[♥♦]/.test(c)?"warm-suit":""} aria-pressed={picks[j]===c} disabled={id===1&&picks.includes(c)&&picks[j]!==c}
            onClick={()=>set(picks.map((x,k)=>k===j?(x===c?"":c):x))}>{id===2&&c===special[3]?"红桃":c}</button>)}</div>
      })}
      <div className="actions">
        <button disabled={!left} onClick={()=>submit(empty)}>{save?"不续局":"跳过"}</button>
        <button className="primary" disabled={!left||(!(first||save)&&!picks.some(Boolean))}
          onClick={()=>submit(first||save?empty.map((_,j)=>j===one?"yes":""):picks)}>{save?"续一局":first?"强制卖":"确认使用"}</button>
      </div>
    </>}
  </div>
}
export function RuneFlash({g}:{g:Game}){
  if(!g.magic)return null;
  const {events,shield,saved}=g.magic,closing=g.phase==="结算";
  const effects=closing?[...(shield.some(Boolean)?["保护生效"]:[]),...(saved?["续命灯 · 续一局"]:[])]:events;
  if(!effects.length||!closing&&(g.phase!=="出牌"||g.count>0))return null;
  return <div className="rune-flash" role="status">{effects.map((x,j)=><span key={j}><Sigil id={x.startsWith("续")?4:x.startsWith("保")?3:x.includes("缩")?1:x==="强制卖"?0:2}/>{x}</span>)}</div>
}
