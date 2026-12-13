// Mirrored portraits share one frame, with different headwear and silhouettes.
export function Court({card}:{card:string}) {
  const suit=card[0], value=card[1];
  const king=value==="K", queen=value==="Q", jack=value==="J";
  const ink="#172d39", gold="#edb74e", cream="#fff1c7";
  const cloth=suit==="♥"||suit==="♦"?"#b72939":"#19556b";
  const hair=king?"#f4ece0":queen?"#552936":"#8e462d";
  if(value==="A") return <svg className="court ace" viewBox="0 0 100 214" aria-hidden="true">
    <path d="M50 9 94 65V149L50 205 6 149V65Z" fill="#fbf1d9" stroke="#c39850" strokeWidth="3"/>
    {[0,180].map(angle=><g key={angle} transform={`rotate(${angle} 50 107)`} fill={gold}>
      <path d="M50 23 58 39 50 55 42 39Z"/>
      <path d="M21 68 35 46Q34 62 50 65Q66 62 65 46L79 68" fill="none" stroke={ink} strokeWidth="3"/>
    </g>)}
    <text x="50" y="133" fill="currentColor" fontFamily="Georgia,serif" fontWeight="bold" fontSize="88" textAnchor="middle">{suit}</text>
  </svg>;
  return <svg className="court" viewBox="0 0 100 214" aria-hidden="true">
    <rect x="2" y="2" width="96" height="210" rx="5" stroke={ink} strokeWidth="4" fill={cream}/>
    {[0,180].map(angle=><g key={angle} transform={`rotate(${angle} 50 107)`} stroke={ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path fill={cloth} d="M4 107V86L32 68H68L96 86V107"/>
      <path fill={gold} d="M7 85 17 79 47 107H32ZM93 85 83 79 53 107H68Z"/>
      <path fill="#f5c59c" d="M40 59H60V77L50 90 40 77Z"/>
      <path fill={hair} d={queen?"M19 82Q12 71 21 55C8 0 92 0 79 55Q88 73 81 82L64 69H36Z":"M25 67Q12 60 20 46Q12 16 50 18Q88 16 80 46Q88 60 75 67L62 60H38Z"}/>
      <path fill="#ffd2a5" d="M27 30H73L71 55Q68 68 50 74Q32 68 29 55Z"/>
      {jack&&<path fill={hair} d="M26 50Q14 32 27 24H74L76 49 63 35Q44 48 26 43Z"/>}
      <path d="M34 46 42 45M58 45 66 46M50 49 47 56 51 57" fill="none"/>
      <path d="M39 50v2m22-2v2" strokeWidth="5"/>
      {king?<path fill={hair} d="M28 52Q36 65 50 59Q64 65 72 52L71 70 50 91 29 70Z"/>:
        <path d="M44 63Q50 67 56 63" fill="none" stroke="#af3639"/>}
      {jack?<g>
        <path fill={cloth} d="M21 35Q6 22 28 12T79 17L83 33Z"/>
        <path fill="#c5343c" d="M68 28Q66 8 92 8Q91 24 68 28Z"/>
        <path fill={gold} d="M21 28H79V36H21Z"/>
      </g>:<g>
        <path fill={gold} d={queen?"M24 33 18 13 39 23 50 6 61 23 82 13 76 33Z":"M22 34 17 8 36 20 50 6 64 20 83 8 78 34Z"}/>
        <path strokeWidth="2" d="M23 28H77"/>
        <circle cx="50" cy="22" r="5" fill="#c82f40"/>
      </g>}
      {queen&&<g fill={gold}><circle cx="24" cy="62" r="5"/><circle cx="76" cy="62" r="5"/></g>}
      <path d="M25 73 50 99 75 73" fill="none" stroke={cream} strokeWidth="6"/>
    </g>)}
    <circle cx="50" cy="107" r="18" fill="#fff8dd" stroke={ink} strokeWidth="3"/>
    <text x="50" y="117" fontFamily="Georgia,serif" fontSize="33" fill="currentColor" textAnchor="middle">{suit}</text>
  </svg>;
}
