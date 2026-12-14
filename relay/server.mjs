import { createServer as http } from "node:http";
import { createServer as https } from "node:https";
import { readFileSync } from "node:fs";
import { WebSocketServer } from "ws";
import { enter } from "./tables.mjs";

const directory=process.env.GONGZHU_TLS;
const origins=(process.env.GONGZHU_ORIGINS??"http://localhost:3000,http://127.0.0.1:3000").split(",");
const tls=()=>({key:readFileSync(directory+"/privkey.pem"),cert:readFileSync(directory+"/fullchain.pem")});
const reject=(_,res)=>res.writeHead(404).end();
const server=directory?https(tls(),reject):http(reject);
if(directory)process.on("SIGHUP",()=>{
  try{server.setSecureContext(tls())}catch{console.error("Certificate reload failed")}
});
server.maxConnections=64;
server.headersTimeout=6000;
server.setTimeout(10000);
const attempts=new Map();
const wss=new WebSocketServer({server,path:"/gongzhu",maxPayload:2048,perMessageDeflate:false,
  verifyClient:({origin})=>origins.includes(origin)});
wss.on("connection",(ws,request)=>{
  const ip=request.socket.remoteAddress,now=Date.now();
  for(const [k,v] of attempts)if(v.start+60000<=now)attempts.delete(k);
  const rate=attempts.get(ip)??{start:now,count:0};
  if(++rate.count>30||(!attempts.has(ip)&&attempts.size>=1024))return ws.close(4008);
  attempts.set(ip,rate);
  let start=now,count=0,social=0;
  ws.until=now+6000;
  ws.on("error",()=>ws.terminate());
  ws.on("close",()=>{if(ws.player)ws.player.table.leave(ws.player)});
  ws.on("message",(data,binary)=>{
    if(ws.readyState!==1)return;
    const t=Date.now();
    if(t-start>=1000){start=t;count=social=0}
    if(binary||count+social>=36)return ws.close(4008);
    ws.until=t+18000;
    const text=data.toString();
    if(text==="pulse"&&ws.player){if(++count>12)ws.close(4008);return}
    let m;
    try{m=JSON.parse(text)}catch{return ws.close(4008)}
    if(!m||typeof m!=="object"||Array.isArray(m))return ws.close(4008);
    // 300 Unicode characters can occupy 1200 bytes. Keep gameplay limits separate.
    if(data.length>1024&&m.type!=="chat")return ws.close(4008);
    if(ws.player&&(m.type==="chat"||m.type==="effect")){
      if(++social>24)return ws.close(4008);
    }else if(++count>12)return ws.close(4008);
    if(!ws.player)enter(ws,m);
    else ws.player.table.action(ws.player,m);
  });
});
setInterval(()=>{
  const now=Date.now();
  for(const ws of wss.clients)if(ws.until<=now)ws.terminate();
},1000).unref();
server.listen(directory?443:8765,directory?"0.0.0.0":"127.0.0.1");
