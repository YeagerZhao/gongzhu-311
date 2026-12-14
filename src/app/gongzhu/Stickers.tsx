export const moods=["大笑","大哭","生气","得意","震惊","思考","求饶","不耐烦"];
export const props=["送鲜花","干杯","敲木槌","扔鸡蛋"];
const dark="#512538",gold="#ffc658",pink="#ffac9f";

export function Pig({item:n}:{item:number}){
  return <svg className={"pig-mood mood-"+n} viewBox="0 0 120 120" aria-hidden="true" fill={pink} stroke={dark} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <g className="mood-head">
      {n===2&&<path fill="#ff7135" stroke="#992d29" d="M24 60Q9 40 29 16L35 31Q58 24 58 3Q80 13 78 30L90 13Q112 49 88 61Z"/>}
      {[0,1].map(i=><g key={i} transform={i?"translate(120) scale(-1 1)":""}>
        <path d="M39 32Q8 8 9 34L14 59 39 41Z" fill="#fc8984"/>
        <path d="M17 32L31 38 19 47Z" fill="#b64354" stroke="none"/>
      </g>)}
      <path fill={n===2?"#ff7163":pink} d="M60 22C90 22 106 39 106 65C116 93 91 106 60 106S4 93 14 65C14 39 30 22 60 22Z"/>
      <path d="M24 49Q32 31 51 30" fill="none" stroke="#ffe3c4" strokeWidth="5"/>
      {n!==2&&<path d="M43 25 39 9 51 15 60 3 69 15 81 9 77 25Z" fill={gold} strokeWidth="3"/>}
      {n!==2&&<path d="M58 16 60 12 63 16 60 20Z" stroke="#cb4936" fill="#ed6444" strokeWidth="2"/>}
      {[0,1].map(i=><g key={i} transform={i?"translate(120) scale(-1 1)":""}>
        <ellipse cx="27" cy="70" rx="10" ry="5.5" stroke="none" fill="#ed6573"/>
        {n===0?<path d="M28 52Q37 35 47 52" fill="none" strokeWidth="6"/>:
         n===1?<><path d="M27 46 45 53 27 57" fill="none" strokeWidth="6"/><path d="M30 60Q24 79 19 85L35 94 41 60Z" fill="#81eaff" stroke="#328fb2" strokeWidth="2"/></>:
         n===2?<><path d="M26 39 49 50" strokeWidth="6"/><circle cx="39" cy="54" r="4" fill={dark}/></>:
         n===7?<g className="eye-roll"><path d="M25 48Q34 69 49 51Z" fill="white" strokeWidth="3"/><circle cx="39" cy="52" r="3" fill={dark}/><path d="M27 40 46 43"/></g>:
         n===5?<><path d={i?"M30 37 44 41":"M29 42Q35 33 43 35"} fill="none"/><ellipse cx={i?35:42} cy="51" rx="3" ry="5" fill={dark}/></>:
         <><circle cx="37" cy="51" r="12" fill={n===6?dark:"#fff9dc"} strokeWidth="3"/>
         <circle cx="37" cy="52" r="4" fill={dark}/>
         {n===6&&<path d="M33 46h1m6 9h.1" stroke="white" strokeWidth="6"/>}</>}
      </g>)}
      {n===0?<path d="M37 78Q60 85 83 78C84 103 38 103 37 78Z" fill="#af2143"/>:
       n===4?<ellipse cx="60" cy="89" rx="8" ry="10" fill="#6c2334"/>:
       <path d={n===3?"M53 87Q71 92 81 78":n===7?"M47 88 70 86":n===1?"M40 94Q60 70 80 94Z":"M48 88Q60 80 72 88"} fill={n===1?"#a6273e":"none"}/>}
      <ellipse cx="60" cy="64" rx="19" ry="12" fill="#ff7780" strokeWidth="3.5"/>
      <path d="M53 62v4m14-4v4" strokeWidth="6"/>
      {n===3&&<g className="shades" fill="#163747"><path d="M16 39H53V49Q54 67 33 62Q19 61 16 39ZM104 39H67V49Q66 67 87 62Q101 61 104 39Z"/><path d="M53 45H67"/><path d="M38 43 27 54m60-11-9 10" stroke="#80ebeb"/></g>}
    </g>
    {n===0&&<g className="tears" fill="#9befff" stroke="#277491" strokeWidth="2"><path d="M19 58Q1 56 4 65T19 58M101 58Q119 56 116 65T101 58"/></g>}
    {n===1&&<path className="tears" stroke="#a3efff" strokeWidth="7" d="m22 87-5 13m81-13 5 13"/>}
    {n===2&&<path className="steam" stroke="#fff8d6" strokeWidth="7" d="m51 70-12 10-8-2m38-8 12 10 8-2"/>}
    {n===4&&<path className="symbol" d="m100 5 14 4-10 21-6-2Zm-5 33h.1" stroke={gold} fill={gold} strokeWidth="7"/>}
    {n===5&&<><path className="symbol" d="M94 14C95-1 119 7 108 21L100 27m-1 11h.1" stroke={gold} strokeWidth="7" fill="none"/><path d="M50 105 43 90Q41 78 50 81L59 91 76 88Q86 90 75 103L66 112Z"/></>}
    {n===6&&<g className="pray"><path d="M60 111 42 109Q39 99 51 85Q58 76 60 87Q62 76 69 85Q81 99 78 109Z" fill="#ffdec0"/><path d="M60 85V109" strokeWidth="3"/></g>}
    {n===7&&<><path d="M9 109H111" stroke={gold} strokeWidth="7"/><g className="watch"><path d="M21 99Q28 71 49 86L46 103Z"/><circle cx="31" cy="88" r="12" fill="#fff4ce"/><path d="M31 81V88L37 90" strokeWidth="3"/></g><ellipse className="tap" cx="87" cy="97" rx="15" ry="9"/></>}
  </svg>;
}

export function Gift({item:n}:{item:number}){
  return <svg className="gift" viewBox="0 0 100 100" aria-hidden="true" stroke="#502536" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
    {n===0?<g transform="rotate(24 50 50)">
      <path d="M50 42V94" stroke="#8fda80" strokeWidth="6"/>
      <path d="M49 81Q21 82 16 56Q42 56 49 81M50 72Q56 46 83 48Q77 73 50 72" fill="#5fc789" stroke="#164c39"/>
      <path d="M19 20Q27 5 43 11Q65-4 76 16L81 15Q82 54 50 56Q20 55 19 20Z" fill="#f54455"/>
      <path d="M26 16Q68 28 59 53M80 15Q52 22 52 41Q47 24 37 23Q32 12 47 12Q65 12 60 23" fill="#ff8672" stroke="#982139"/>
      </g>:n===1?<g transform="rotate(14 50 50)">
      <path d="M65 32H81Q96 32 92 53Q89 72 67 71" stroke={gold} strokeWidth="10" fill="none"/>
      <rect x="14" y="22" width="55" height="66" rx="9" fill="#f4a735"/>
      <path d="M26 42V75M40 46V75M55 40V75" stroke="#ffe898" strokeWidth="6"/>
      <path d="M15 38Q1 32 12 18Q17 11 25 14Q29 0 43 10Q56 2 61 15Q84 15 69 34Q58 42 50 35H41V49Q33 58 28 49V36Z" fill="#fff4d8"/>
      </g>:n===2?<g transform="rotate(39 50 50)">
      <rect x="42" y="28" width="16" height="67" rx="8" fill="#e7a451"/>
      <rect x="9" y="13" width="82" height="40" rx="7" fill="#b55f36"/>
      <path d="M23 16V50M77 16V50" stroke={gold} strokeWidth="8"/>
      <path d="M35 24H65" stroke="#ffa758" strokeWidth="6"/>
      </g>:<><path d="M50 7C85 7 108 91 50 91S15 7 50 7Z" fill="#ffedcd"/><path d="M36 32Q41 22 49 22" stroke="white" strokeWidth="8" fill="none"/><path d="M34 74Q60 87 74 59" fill="none" stroke="#edbe83" strokeWidth="6"/></>}
  </svg>;
}
