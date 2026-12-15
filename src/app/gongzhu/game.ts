export const suits = ["♠", "♥", "♣", "♦"];
export const ranks = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
export const special = ["♠Q", "♦J", "♣10", "♥A"];
export const seats = [0,1,2,3];
export const rank = (c:string) => ranks.indexOf(c.slice(1)) + 2;
export const sortHand = (hand:string[]) => [...hand].sort((a,b) =>
  (suits.indexOf(a[0])-suits.indexOf(b[0]))*20 + rank(b)-rank(a));
export type Sale = { owner:number; type:"天"|"地"|"卖"|"强"|"缩"|"技"; factor:number };
type Sales = Record<string,Sale>;
export const turnSeconds=120;
export const intermissionSeconds=5;
export const saleSeconds={天:5,地:5,卖:15};
type Play = {seat:number; card:string; auto?:boolean};
export type Phase = "天"|"发牌"|"地"|"卖"|"公布"|"出牌"|"收牌"|"结算"|"技能"|"强制卖"|"续局";
export type Move = {action:"sell"|"play"|"ready"|"pass"|"skill"; card?:string;step?:Phase;picks?:string[]};
export type Game = {
  magic?:Magic;
  hands:string[][]; pile:string[][]; sales:Sales; phase:Phase;
  turn:number; trick:Play[]; history:{plays:Play[];winner:number}[]; led:string[]; count:number;
  round:number; totals:number[]; results:ReturnType<typeof score>[];
  over:boolean; deadline:number; ready:boolean[]; pending:string[][];
};
export const runeNames=["施瓦辛格","缩头龟","双生镜","膨胀神劵","续命灯"];
export const skillNames=["强制卖","缩一手","翻倍","满 900 减 100","苟一把"];
export type Loadout={items:number[];overload:boolean};
export const starter=():Loadout=>({items:[0,1,2],overload:false});
export function slots(items:number[]){return items.reduce((n,id)=>n+(id===0?3:2),0)}
export function validLoadout(x:Loadout){
  return !!x&&typeof x.overload==="boolean"&&Array.isArray(x.items)&&x.items.length<=4&&
    x.items.every(r=>Number.isInteger(r)&&r>=0&&r<runeNames.length)&&slots(x.items)<=(x.overload?9:7);
}
export function botKit(i:number):Loadout{
  return {items:[[2,3,4],[0,2,4],[1,2,3],[2,2,4]][i].slice(),overload:false};
}
export type RuneUse={seat:number;id:number;card?:string};
type Magic={
  uses:RuneUse[];
  kits:(Loadout&{spent:number[]})[];
  boosts:Record<string,number>; events:string[]; shield:number[]; saved:boolean;
};
function resetMagic(kits:Magic["kits"]):Magic{
  return {kits,uses:[],boosts:{},events:[],shield:seats.map(()=>0),saved:false};
}
export function enchantedDeal(kits:Loadout[],now=Date.now()){
  if(kits.length!==4||!kits.every(validLoadout))throw Error("符文配置无效");
  const g=deal(undefined,now);
  g.magic=resetMagic(kits.map(k=>({items:[...k.items],overload:k.overload,spent:[]})));
  return g;
}
export function inSkill(g:Game){return g.phase==="强制卖"||g.phase==="技能"||g.phase==="续局"}
export function pigKind(g:Game,i:number){
  if(wonMatch(g,i))return "";
  return g.totals[i]>=1000?"红猪":g.totals[i]<=-1000?"普通猪":"";
}
function losers(g:Game){return seats.filter(i=>pigKind(g,i))}
// Each entry corresponds to a private slot. A public double never looks up the card holder.
export function targets(g:Game,i:number,index:number):string[]{
  const kit=g.magic?.kits[i];
  if(!kit||kit.spent.includes(index))return [];
  const id=kit.items[index];
  if(g.phase==="续局")return id===4&&pigKind(g,i)?["yes"]:[];
  if(g.phase==="强制卖")return id===0&&special.some(c=>!g.sales[c])?["yes"]:[];
  if(g.phase!=="技能")return [];
  if(id===1)return special.filter(c=>g.sales[c]?.owner===i&&g.sales[c].type!=="缩");
  return id===2?special:[];
}
function available(g:Game,i:number){
  return !!g.magic?.kits[i].items.some((_,j)=>targets(g,i,j).length);
}
function beginStep(g:Game,phase:Phase,now:number){
  g.phase=phase;
  g.deadline=now+1000*(phase==="出牌"?turnSeconds:phase==="结算"?intermissionSeconds:phase==="强制卖"?8:15);
  g.pending=seats.map(()=>[]);
  g.ready=seats.map(()=>false);
  if(!inSkill(g))return;
  g.ready=seats.map(i=>!available(g,i));
  if(phase==="续局"&&losers(g).some(i=>g.ready[i])){
    g.over=true;beginStep(g,"结算",now);
  }else if(g.ready.every(Boolean))resolveStep(g,now);
}
function resolveStep(g:Game,now:number,forceSeat?:number){
  const magic=g.magic!;
  if(g.phase==="续局"){
    const saved=losers(g).every(i=>g.pending[i].includes("yes"));
    if(saved)for(const i of losers(g)){
      magic.kits[i].spent.push(g.pending[i].indexOf("yes"));
      magic.uses.push({seat:i,id:4});
    }
    magic.saved=saved;
    g.over=!saved;
    return beginStep(g,"结算",now);
  }
  if(g.phase==="强制卖"){
    const i=forceSeat??g.pending.findIndex(p=>p.includes("yes"));
    if(i>=0){
      magic.kits[i].spent.push(g.pending[i].indexOf("yes"));
      magic.uses.push({seat:i,id:0});
      for(const c of special)g.sales[c]??={owner:g.hands.findIndex(h=>h.includes(c)),type:"技",factor:2};
      magic.events.push("强制卖");
    }
    return beginStep(g,"技能",now);
  }
  for(const i of seats){
    const kit=magic.kits[i];
    g.pending[i].forEach((c,j)=>{
      if(!c)return;
      kit.spent.push(j);
      // Publish only resolved uses. A double names its target, never its holder.
      magic.uses.push({seat:i,id:kit.items[j],card:c});
      if(kit.items[j]===1){
        g.sales[c]={owner:i,type:"缩",factor:1};
        magic.events.push(c+" 缩回");
      }
      if(kit.items[j]===2)magic.boosts[c]=(magic.boosts[c]??1)*2;
    });
  }
  for(const [c,x] of Object.entries(magic.boosts))magic.events.push((c==="♥A"?"红桃":c)+" ×"+x);
  beginStep(g,"出牌",now);
}
function submitRunes(g:Game,i:number,m:Move,now:number,bot=false){
  const kit=g.magic?.kits[i],p=m.picks;
  if(!kit||!inSkill(g)||g.ready[i]||now>=g.deadline||m.step!==g.phase||
     !Array.isArray(p)||p.length!==kit.items.length)return false;
  const unique=new Set<string>();
  for(const [j,c] of p.entries()){
    if(c==="")continue;
    if(!targets(g,i,j).includes(c))return false;
    if(kit.items[j]!==2){
      if(unique.has(c))return false;
      unique.add(c);
    }
  }
  g.pending[i]=p.slice();g.ready[i]=true;
  // Bots decide immediately but defer their force until the humans pass or time out.
  if(g.phase==="强制卖"&&!bot&&p.includes("yes"))resolveStep(g,now,i);
  else if(g.ready.every(Boolean))resolveStep(g,now);
  return true;
}
export function prepareSkills(g:Game,bot:(i:number)=>boolean,now=Date.now()){
  while(inSkill(g)){
    const phase=g.phase;
    for(const i of seats){
      if(g.ready[i]||!bot(i))continue;
      const taken=new Set<string>(),hand=g.hands[i];
      const picks=g.magic!.kits[i].items.map((id,j)=>{
        const choices=targets(g,i,j);
        if(!choices.length)return "";
        if(id===2)return hand.includes("♦J")?"♦J":hand.filter(c=>c[0]==="♠").length>=4?"♠Q":"♥A";
        if(id===0&&!hand.includes("♦J")&&hand.includes("♠Q"))return "";
        const c=choices.find(x=>!taken.has(x)&&x!=="♦J");
        if(c)taken.add(c);
        return c??"";
      });
      submitRunes(g,i,{action:"skill",step:phase,picks},now,true);
      if(g.phase!==phase)break;
    }
    if(g.phase===phase)return;
  }
}
function roundScore(g:Game,i:number){
  const result=score(g.pile[i],g.sales,g.magic?.boosts);
  if(g.magic?.kits[i].overload)result.points*=2;
  return result;
}
export function score(cards:string[], sales:Sales,boosts:Record<string,number>={}) {
  const factor = (c:string) => (sales[c]?.factor ?? 1)*(boosts[c]??1);
  const hearts = cards.filter(c=>c[0]==="♥");
  const full = hearts.length===13;
  const red = hearts.reduce((sum,c)=>sum+(rank(c)<5?0:10*Math.max(1,rank(c)-9)),0)
    * (full?1:-1) * factor("♥A");
  const pig = cards.includes("♠Q") ? -100*factor("♠Q") : 0;
  const sheep = cards.includes("♦J") ? 100*factor("♦J") : 0;
  const multiplier = cards.includes("♣10") ? 2*factor("♣10") : 1;
  const empty = multiplier>1 && cards.length===1;
  const sweep = full && !!pig && !!sheep && multiplier>1;
  const points = empty ? 25*multiplier : (red+pig+sheep)*multiplier;
  return {red,pig,sheep,multiplier,points:points||0,tag:sweep?"大齐":full?"全红":empty?"空变":""};
}
// Totals include this round only after settlement. Recompute the whole pile
// because a transformer, a sweep or a zero-point heart can revalue earlier cards.
export function liveScore(g:Game,i:number) {
  const round=g.results[i]??roundScore(g,i);
  const total=g.totals[i]+(g.results[i]?0:round.points);
  return {round:round.points,total,tag:round.tag};
}
export function deal(previous?:Game, now=Date.now()):Game {
  const deck = suits.flatMap(s=>ranks.map(r=>s+r));
  for(let i=deck.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  const hands = seats.map(i=>deck.filter((_,n)=>n%4===i));
  return {...(previous?.magic?{magic:resetMagic(previous.magic.kits)}:{}),hands,pile:seats.map(()=>[]),sales:{},phase:"天",
    turn:previous?previous.pile.findIndex(p=>p.includes("♠Q")):hands.findIndex(h=>h.includes("♠2")),
    trick:[],history:[],led:[],count:0,round:(previous?.round??0)+1,totals:previous?.totals.slice()??[0,0,0,0],
    results:[],over:false,deadline:now+saleSeconds.天*1000,ready:seats.map(()=>false),pending:seats.map(()=>[])};
}
export function options(g:Game,i:number) {
  const h=g.hands[i];
  const pool=g.phase==="天"?h.slice(0,1):g.phase==="地"?h.slice(-1):g.phase==="卖"?h:[];
  return pool.filter(c=>special.includes(c)&&!g.sales[c]);
}
// Only the lead suit is protected. Discarding off suit is always allowed.
export function legal(g:Game) {
  const h=g.hands[g.turn];
  const lead=g.trick[0]?.card[0];
  const same=h.filter(c=>c[0]===lead);
  if(lead && !same.length) return h;
  return (lead?same:h).filter(c=>!g.sales[c] || g.sales[c].type==="缩" || g.led.includes(c[0]) ||
    !h.some(other=>other!==c && other[0]===c[0]));
}
function winner(trick:Play[]) {
  return trick.reduce((best,p)=>p.card[0]===best.card[0] && rank(p.card)>rank(best.card)?p:best);
}
function closeSale(g:Game,now:number) {
  const type=g.phase;
  if(type!=="天"&&type!=="地"&&type!=="卖") return;
  for(const i of seats) for(const c of g.pending[i]) {
    g.sales[c]={owner:i,type,factor:type==="卖"?2:4};
  }
  if(Object.keys(g.sales).length===3) {
    const c=special.find(c=>!g.sales[c])!;
    g.sales[c]={owner:g.hands.findIndex(h=>h.includes(c)),type:"强",factor:2};
  }
  g.ready=seats.map(()=>false);
  g.pending=seats.map(()=>[]);
  g.phase=type==="天"?"发牌":type==="地" && Object.keys(g.sales).length<4?"卖":"出牌";
  // Publish the original sales before even an instant bot can force the rest.
  if(g.phase==="出牌"&&g.magic){
    g.phase="公布";
    g.deadline=now+2000;
    return;
  }
  g.deadline=now+(g.phase==="发牌"?1800:g.phase==="卖"?saleSeconds.卖*1000:turnSeconds*1000);
}
// Keep the 5-second display even when the table is empty. Only the authority
// sees all four hands and can end that phase at the 3-second mark.
export function nextDeadline(g:Game){
  if((g.phase==="天"||g.phase==="地")&&!seats.some(i=>options(g,i).length))return g.deadline-3000;
  return g.deadline;
}
export function finishQuickSale(g:Game,now=Date.now()){
  if(g.phase!=="天"&&g.phase!=="地")return false;
  const eligible=seats.filter(i=>options(g,i).length);
  if(!eligible.length||!eligible.every(i=>g.ready[i]))return false;
  closeSale(g,now);
  return true;
}
// In practice, each bot decides once per eligible card in each sale phase.
// Closing the earth phase can immediately open the ordinary sale phase.
export function preparePracticeSale(g:Game,now=Date.now()) {
  while(g.phase==="天"||g.phase==="地"||g.phase==="卖"){
    for(const i of [1,2,3]){
      if(g.ready[i]) continue;
      g.pending[i]=options(g,i).filter(()=>Math.random()<0.5);
      g.ready[i]=true;
    }
    // Pending bot choices are simultaneous. Only closeSale can force the fourth card.
    if(g.phase!=="卖"){
      if(!finishQuickSale(g,now))return;
      continue;
    }
    if(options(g,0).length) return;
    closeSale(g,now);
  }
}

export function move(g:Game,i:number,m:Move,now=Date.now()) {
  if(m?.action==="skill")return submitRunes(g,i,m,now);
  const c=m?.card;
  if(g.phase==="出牌" && i===g.turn && m?.action==="play" && c && legal(g).includes(c)) {
    g.hands[i].splice(g.hands[i].indexOf(c),1);
    g.trick.push({seat:i,card:c});
    g.turn=(i+1)%4;
    g.deadline=now+turnSeconds*1000;
    if(g.trick.length===4) {
      g.turn=winner(g.trick).seat;
      g.history.push({plays:g.trick,winner:g.turn});
      g.pile[g.turn].push(...g.trick.map(p=>p.card).filter(c=>special.includes(c)||c[0]==="♥"));
      g.phase="收牌";
      g.deadline=now+1400;
    }
    return true;
  }
  if(!["天","地","卖"].includes(g.phase)||g.ready[i]||now>=g.deadline) return false;
  if(g.phase==="天"||g.phase==="地"){
    const [card]=options(g,i);
    if(!card) return false;
    if(m?.action==="sell"&&c===card) g.pending[i]=[card];
    else if(m?.action!=="ready") return false;
    g.ready[i]=true;
    finishQuickSale(g,now);
    return true;
  }
  if(m?.action==="sell" && c && options(g,i).includes(c)) {
    const pending=g.pending[i];
    if(pending.includes(c)) pending.splice(pending.indexOf(c),1);
    else pending.push(c);
    return true;
  }
  if((m?.action==="ready" || m?.action==="pass") && g.phase==="卖") {
    if(m.action==="pass") g.pending[i]=[];
    g.ready[i]=true;
    if(g.ready.every(Boolean)) closeSale(g,now);
    return true;
  }
  return false;
}
export function wonMatch(g:Game,i:number) {
  return g.results[i]?.tag==="大齐";
}
export function advance(g:Game,now=Date.now()) {
  if(now<nextDeadline(g)) return;
  if(g.phase==="公布")return beginStep(g,"强制卖",now);
  if(inSkill(g))return resolveStep(g,now);
  if(g.phase==="结算") {
    if(!g.over) Object.assign(g,deal(g,now));
    return;
  }
  if(g.phase==="出牌") {
    move(g,g.turn,{action:"play",card:botCard(g)},now);
    g.trick[g.trick.length-1].auto=true;
  } else if(g.phase==="发牌") {
    g.phase="地";
    g.deadline=now+saleSeconds.地*1000;
  } else if(g.phase==="收牌") {
    const suit=g.trick[0].card[0];
    if(!g.led.includes(suit)) g.led.push(suit);
    g.trick=[];
    g.count++;
    g.phase="出牌";
    g.deadline=now+turnSeconds*1000;
    if(g.count===13) {
      g.phase="结算";
      g.results=seats.map(i=>roundScore(g,i));
      g.totals=g.totals.map((n,i)=>{
        const next=n+g.results[i].points;
        if(!g.magic||next>-900)return next;
        const refund=100*g.magic.kits[i].items.filter(r=>r===3).length;
        g.magic.shield[i]=refund;
        if(refund)g.magic.uses.push({seat:i,id:3});
        return next+refund;
      });
      const victory=seats.some(i=>wonMatch(g,i)),penalty=losers(g).length>0;
      if(g.magic&&!victory&&penalty)return beginStep(g,"续局",now);
      g.over=victory||penalty;
      g.deadline=now+intermissionSeconds*1000;
    }
  } else closeSale(g,now);
}

// Keep undealt cards, other hands and unannounced decisions on the host.
export function view(g:Game,i:number) {
  const n=g.phase==="天"?1:g.phase==="发牌"?Math.max(1,Math.min(12,13-Math.ceil((g.deadline-Date.now())/150))):13;
  const sales=Object.fromEntries(Object.entries(g.sales).filter(([c,s])=>
    n===13 || g.hands[s.owner].slice(0,n).includes(c)));
  return {...g,sales,turn:inSkill(g)||["天","发牌","地","卖","公布"].includes(g.phase)?-1:g.turn,
    hands:g.hands.map((h,j)=>i===j?h.slice(0,n):Array(Math.min(n,h.length)).fill("")),
    pending:g.pending.map((p,j)=>i===j?[...p]:[]),ready:g.ready.map((r,j)=>i===j&&r)};
}
export function botSale(g:Game,i:number) {
  const h=g.phase==="天"?g.hands[i].slice(0,1):g.hands[i];
  for(const c of options(g,i)) {
    if(g.pending[i].includes(c)) continue;
    const count=h.filter(x=>x[0]===c[0]).length;
    if(c==="♦J" || (g.phase!=="天" && (c==="♠Q"?count>=5:c==="♥A"?count>=6:h.includes("♦J"))))
      g.pending[i].push(c);
  }
  if(g.phase==="卖") move(g,i,{action:"ready"});
  else if(g.phase==="天"||g.phase==="地")g.ready[i]=true;
}
export function botCard(g:Game) {
  const cards=[...legal(g)].sort((a,b)=>rank(a)-rank(b));
  if(!g.trick.length) return cards.find(c=>!special.includes(c))??cards[0];
  const high=winner(g.trick).card;
  const safe=cards.filter(c=>c[0]!==high[0]||rank(c)<rank(high));
  const negative=g.trick.some(p=>p.card==="♠Q"||p.card[0]==="♥");
  const win=cards.filter(c=>!safe.includes(c));
  if(!negative && g.trick.some(p=>p.card==="♦J") && win.length) return win.at(-1)!;
  if(safe.length) {
    if(safe.includes("♠Q")) return "♠Q";
    if(negative && safe.includes("♣10")) return "♣10";
    return safe.reverse().find(c=>c[0]==="♥")??safe.find(c=>c!=="♦J")??safe[0];
  }
  return cards.find(c=>c!=="♠Q")??cards[0];
}
