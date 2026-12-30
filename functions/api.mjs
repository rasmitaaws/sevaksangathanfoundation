import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
const context=(process.env.CONTEXT||"production").replace(/[^a-z0-9-]/gi,"").slice(0,16) || "production";
const store=()=>getStore({name:"foundation-"+context+"-data",consistency:"strong"});
const json=(statusCode,body,headers={})=>({statusCode,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers},body:JSON.stringify(body)});
const bodyOf=e=>{try{return JSON.parse(e.body||"{}")}catch{return {}}};
const secret=()=>process.env.SESSION_SECRET||"";
const sign=v=>createHmac("sha256",secret()).update(v).digest("hex");
function makeToken(){const p=String(Date.now()+28800000)+"."+randomBytes(18).toString("hex");return p+"."+sign(p)}
function valid(e){const h=e.headers?.authorization||e.headers?.Authorization||"",p=h.replace(/^Bearer\s+/i,"").split(".");if(p.length!==3||!secret())return false;const q=p[0]+"."+p[1],x=sign(q);try{const a=Buffer.from(p[2]),b=Buffer.from(x);return Number(p[0])>Date.now()&&a.length===b.length&&timingSafeEqual(a,b)}catch{return false}}
async function read(k,f){return (await store()).get(k,{type:"json"})??f}
async function write(k,v){await (await store()).setJSON(k,v)}
const clean=(v,n=2000)=>String(v??"").trim().slice(0,n);
const list=(a,fields)=>Array.isArray(a)?a.slice(0,250).map(x=>Object.fromEntries(fields.map(([k,n])=>[k,clean(x?.[k],n)]))).filter(x=>Object.values(x).some(Boolean)):[];
const defaults={mission:"We work for animal welfare and community well-being through practical, compassionate initiatives.",vision:"Our vision is a society where every life is treated with dignity and care.",activities:[],gallery:[],events:[],videos:[]};
function pdfEscape(v){return String(v??"").normalize("NFKD").replace(/[^\x20-\x7E]/g,"").replace(/([\\()])/g,"\\$1").slice(0,150)}
function makePdf(lines){
 const c=["BT","/F1 11 Tf","50 790 Td","15 TL"];lines.forEach((v,i)=>{if(i)c.push("T*");c.push("("+pdfEscape(v)+") Tj")});c.push("ET");
 const s=c.join("\n"),o=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+Buffer.byteLength(s)+" >>\nstream\n"+s+"\nendstream"];
 let out="%PDF-1.4\n",offset=[0];o.forEach((v,i)=>{offset.push(Buffer.byteLength(out));out+=(i+1)+" 0 obj\n"+v+"\nendobj\n"});
 const x=Buffer.byteLength(out);out+="xref\n0 "+(o.length+1)+"\n0000000000 65535 f \n";for(let i=1;i<offset.length;i++)out+=String(offset[i]).padStart(10,"0")+" 00000 n \n";out+="trailer\n<< /Size "+(o.length+1)+" /Root 1 0 R >>\nstartxref\n"+x+"\n%%EOF";return Buffer.from(out,"binary");
}
async function sendMail(item,pdf){
 if(!process.env.RESEND_API_KEY||!process.env.RECEIPT_FROM||!item.data.email)return {sent:false,reason:"Email is not configured or donor email is missing."};
 const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+process.env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({from:process.env.RECEIPT_FROM,to:[item.data.email],subject:"Donation acknowledgement — Sebhak Sangathan Foundation",text:"Dear "+item.data.name+",\n\nYour donation transfer has been marked verified by the Foundation. Please find the acknowledgement attached. This is an internal acknowledgement, not a statutory 80G certificate. Tax treatment is subject to applicable law and the Foundation's provisional approval conditions.\n\nSebhak Sangathan Foundation",attachments:[{filename:"donation-acknowledgement-"+item.id+".pdf",content:pdf.toString("base64")}]})});
 if(!r.ok)throw new Error("Email provider returned "+r.status);return {sent:true};
}
export default async function handler(event){
 if((event.body||"").length>7500000)return json(413,{error:"Request is too large."});
 const method=event.httpMethod;let path=event.path||"/";const at=path.indexOf("/api");if(at>=0)path=path.slice(at+4)||"/";
 if(method==="OPTIONS")return {statusCode:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"content-type,authorization","access-control-allow-methods":"GET,POST,PUT,OPTIONS"},body:""};
 if(path==="/health"&&method==="GET")return json(200,{ok:true,service:"Sebhak Sangathan Foundation API"});
 if(path==="/content"&&method==="GET")return json(200,{...defaults,...(await read("content",{}))});
 const mm=path.match(/^\/media\/([a-f0-9]{24})$/);
 if(mm&&method==="GET"){const k="media/"+mm[1],entry=await (await store()).getWithMetadata(k,{type:"arrayBuffer"});if(!entry?.data)return json(404,{error:"Image not found."});return {statusCode:200,headers:{"content-type":entry.metadata?.contentType||"application/octet-stream","cache-control":"public, max-age=31536000, immutable","x-content-type-options":"nosniff"},body:Buffer.from(entry.data).toString("base64"),isBase64Encoded:true}}
 if(path==="/submit"&&method==="POST"){
  const b=bodyOf(event),kind=clean(b.kind,20);if(!["contact","volunteer","donation"].includes(kind))return json(400,{error:"Invalid submission type."});
  if(clean(b.website,200))return json(201,{ok:true,message:"Thank you. Your details were received."});
  if(!(b.consent===true||b.consent==="yes"))return json(400,{error:"Please confirm the privacy notice before submitting."});
  const req=kind==="donation"?["name","amount","paymentReference","phone"]:kind==="volunteer"?["name","phone"]:["name","message"];if(req.some(k=>!clean(b[k],300)))return json(400,{error:"Please complete all required fields."});
  if(kind==="donation"&&(!Number.isFinite(Number(b.amount))||Number(b.amount)<=0))return json(400,{error:"Enter a valid donation amount."});
  const data=Object.fromEntries(["name","phone","email","message","amount","paymentDate","paymentReference"].filter(k=>b[k]!==undefined).map(k=>[k,clean(b[k],k==="message"?2000:300)]));
  data.consent=true;const item={id:randomBytes(12).toString("hex"),kind,status:kind==="donation"?"PENDING":"NEW",createdAt:new Date().toISOString(),data};const all=await read("submissions",[]);all.unshift(item);await write("submissions",all.slice(0,5000));return json(201,{ok:true,message:kind==="donation"?"Your details were received. The Foundation will verify the transfer before marking it verified.":"Thank you. Your submission has been received.",id:item.id});
 }
 if(path==="/admin/login"&&method==="POST"){const cfg=process.env.ADMIN_PASSWORD,pass=String(bodyOf(event).password||"");if(!cfg||!secret()||pass.length!==cfg.length)return json(401,{error:"Administrator access is not configured or the password is incorrect."});const a=Buffer.from(pass),b=Buffer.from(cfg);if(!timingSafeEqual(a,b))return json(401,{error:"Incorrect administrator password."});return json(200,{token:makeToken(),expiresIn:28800})}
 if(path.startsWith("/admin/")){
  if(!valid(event))return json(401,{error:"Your session has expired. Please sign in again."});
  if(path==="/admin/submissions"&&method==="GET")return json(200,{items:await read("submissions",[])});
  if(path==="/admin/upload"&&method==="POST"){
   const b=bodyOf(event),mime=clean(b.mime,80);if(!["image/jpeg","image/png","image/webp"].includes(mime))return json(400,{error:"Only JPEG, PNG and WebP images are supported."});
   if(typeof b.data!=="string"||b.data.length>5600000)return json(413,{error:"Image is too large. Maximum image size is 4 MB."});const bytes=Buffer.from(b.data,"base64");if(!bytes.length||bytes.length>4194304)return json(413,{error:"Image must be under 4 MB."});
   const ok=mime==="image/jpeg"?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):mime==="image/png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WEBP";if(!ok)return json(400,{error:"Image content does not match its file type."});
   const id=randomBytes(12).toString("hex");await (await store()).set("media/"+id,bytes,{metadata:{contentType:mime}});return json(201,{id,url:"https://"+(event.headers?.host||"sevaksangathanfoundation.netlify.app")+"/api/media/"+id});
  }
  if(path==="/admin/receipt"&&method==="POST"){
   const id=clean(bodyOf(event).id,40),all=await read("submissions",[]),item=all.find(x=>x.id===id&&x.kind==="donation");if(!item)return json(404,{error:"Donation record not found."});if(item.status!=="VERIFIED")return json(409,{error:"Verify the donation after reconciling the bank/UPI transfer before issuing an acknowledgement."});
   const d=item.data,lines=["SEBHAK SANGATHAN FOUNDATION","DONATION ACKNOWLEDGEMENT","","Acknowledgement reference: "+item.id,"Date: "+new Date().toISOString().slice(0,10),"Donor: "+d.name,"Phone: "+d.phone,"Email: "+(d.email||"Not provided"),"Amount received: INR "+d.amount,"Payment date: "+(d.paymentDate||"Not provided"),"Transaction reference: "+d.paymentReference,"","The Foundation acknowledges the donation recorded above.","","IMPORTANT: This is an internal donation acknowledgement only.","It is not a statutory 80G certificate or a guarantee of tax deduction.","Any tax treatment is subject to applicable law and approval conditions.","","Registered Section 8 company | CIN: U88900OD2026NPL052666","Plot No-29, Sauria, PO-Biratung, PS-Gop, Puri, Odisha 752116","Email: sevaksanghathanfoundation@gmail.com"];
   const pdf=makePdf(lines);let email={sent:false,reason:"Email not requested."};if(bodyOf(event).sendEmail===true){try{email=await sendMail(item,pdf)}catch(e){email={sent:false,reason:e.message}}}return json(200,{filename:"donation-acknowledgement-"+item.id+".pdf",pdf:pdf.toString("base64"),email});
  }
  if(path==="/admin/content"&&method==="PUT"){const b=bodyOf(event),c={mission:clean(b.mission,3000),vision:clean(b.vision,3000),activities:list(b.activities,[["title",120],["description",1000],["icon",12]]),gallery:list(b.gallery,[["url",2000],["alt",200]]).filter(x=>/^https:\/\//i.test(x.url)||/^\/api\/media\/[a-f0-9]{24}$/.test(x.url)),events:list(b.events,[["title",160],["date",40],["description",1000]]),videos:list(b.videos,[["url",2000],["title",160]]).filter(x=>/youtube\.com|youtu\.be/i.test(x.url))};await write("content",c);return json(200,{ok:true})}
  if(path==="/admin/submission"&&method==="PUT"){const b=bodyOf(event),allowed=["NEW","REVIEWED","PENDING","VERIFIED","REJECTED"];if(!allowed.includes(b.status))return json(400,{error:"Invalid status."});const all=await read("submissions",[]),i=all.findIndex(x=>x.id===b.id);if(i<0)return json(404,{error:"Submission not found."});all[i].status=b.status;all[i].updatedAt=new Date().toISOString();await write("submissions",all);return json(200,{ok:true,item:all[i]})}
 }
 return json(404,{error:"Not found."});
}