import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

const store = () => getStore({ name: "foundation-data", consistency: "strong" });
const json = (statusCode, body, headers={}) => ({ statusCode, headers: { "content-type":"application/json; charset=utf-8", "access-control-allow-origin":"*", "access-control-allow-headers":"content-type,authorization", "access-control-allow-methods":"GET,POST,PUT,OPTIONS", ...headers }, body: JSON.stringify(body) });
const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
function sign(value){ return createHmac("sha256",secret()).update(value).digest("hex"); }
function token(){ const exp=Date.now()+8*60*60*1000, nonce=randomBytes(12).toString("hex"), payload=String(exp)+"."+nonce; return payload+"."+sign(payload); }
function valid(event){ const h=event.headers?.authorization||event.headers?.Authorization||"", t=h.replace(/^Bearer\s+/i,""); const p=t.split("."); if(p.length!==3||!secret()) return false; const payload=p[0]+"."+p[1], expected=sign(payload); try { return Number(p[0])>Date.now() && timingSafeEqual(Buffer.from(p[2]),Buffer.from(expected)); } catch { return false; } }
const bodyOf = e => { try{return JSON.parse(e.body||"{}")}catch{return {}} };
async function read(key, fallback){ const v=await (await store()).get(key,{type:"json"}); return v??fallback; }
async function write(key,v){ await (await store()).setJSON(key,v); }
export default async function handler(event){
 const method=event.httpMethod, path=(event.path||"").replace(/^.*?\/api/,"")||"/";
 if(method==="OPTIONS") return json(204,{});
 if(path==="/health"&&method==="GET") return json(200,{ok:true,service:"Sebhak Sangathan Foundation API"});
 if(path==="/content"&&method==="GET"){ const content=await read("content",null); return json(200,content||{foundation:{name:"Sebhak Sangathan Foundation"},activities:[],gallery:[],videos:[],events:[]}); }
 if(path==="/submit"&&method==="POST"){
  const b=bodyOf(event), kind=String(b.kind||"contact");
  if(!["contact","volunteer","donation"].includes(kind)) return json(400,{error:"Invalid submission type"});
  const required=kind==="donation"?["name","amount","paymentReference","phone"]:kind==="volunteer"?["name","phone"]:["name","message"];
  if(required.some(k=>!String(b[k]??"").trim())) return json(400,{error:"Please complete all required fields."});
  const item={id:randomBytes(9).toString("hex"),kind,status:kind==="donation"?"PENDING":"NEW",createdAt:new Date().toISOString(),data:Object.fromEntries(Object.entries(b).filter(([k])=>k!=="kind"))};
  const all=await read("submissions",[]); all.unshift(item); await write("submissions",all.slice(0,5000));
  return json(201,{ok:true,message:"Thank you. Your submission has been received.",id:item.id});
 }
 if(path==="/admin/login"&&method==="POST"){
  const b=bodyOf(event), pass=String(b.password||""), configured=process.env.ADMIN_PASSWORD;
  if(!configured||pass.length!==configured.length||!timingSafeEqual(Buffer.from(pass),Buffer.from(configured))) return json(401,{error:"Invalid credentials or ADMIN_PASSWORD is not configured."});
  return json(200,{token:token(),expiresIn:28800});
 }
 if(path.startsWith("/admin/")){
  if(!valid(event)) return json(401,{error:"Please sign in again."});
  if(path==="/admin/submissions"&&method==="GET") return json(200,{items:await read("submissions",[])});
  if(path==="/admin/content"&&method==="PUT"){ const b=bodyOf(event); await write("content",b); return json(200,{ok:true}); }
  if(path==="/admin/submission"&&method==="PUT"){
   const b=bodyOf(event), all=await read("submissions",[]), i=all.findIndex(x=>x.id===b.id);
   if(i<0)return json(404,{error:"Submission not found"}); all[i].status=String(b.status||"REVIEWED"); await write("submissions",all); return json(200,{ok:true});
  }
 }
 return json(404,{error:"Not found"});
}
