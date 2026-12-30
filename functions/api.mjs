import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

const store = () => getStore({ name: "foundation-data", consistency: "strong" });
const json = (statusCode, body, headers = {}) => ({
  statusCode,
  headers: {"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers},
  body: JSON.stringify(body)
});
const bodyOf = event => { try { return JSON.parse(event.body || "{}"); } catch { return {}; } };
const secret = () => process.env.SESSION_SECRET || "";
const sign = value => createHmac("sha256", secret()).update(value).digest("hex");
function makeToken() {
  const payload = String(Date.now() + 8 * 60 * 60 * 1000) + "." + randomBytes(18).toString("hex");
  return payload + "." + sign(payload);
}
function valid(event) {
  const header = event.headers?.authorization || event.headers?.Authorization || "";
  const parts = header.replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3 || !secret()) return false;
  const payload = parts[0] + "." + parts[1], expected = sign(payload);
  try {
    const a = Buffer.from(parts[2]), b = Buffer.from(expected);
    return Number(parts[0]) > Date.now() && a.length === b.length && timingSafeEqual(a, b);
  } catch { return false; }
}
async function read(key, fallback) { return (await store()).get(key, {type:"json"}) ?? fallback; }
async function write(key, value) { await (await store()).setJSON(key, value); }
const cleanText = (v, max = 2000) => String(v ?? "").trim().slice(0, max);
const cleanList = (items, fields) => Array.isArray(items) ? items.slice(0, 250).map(item => Object.fromEntries(fields.map(([key,max]) => [key, cleanText(item?.[key], max)]))).filter(item => Object.values(item).some(Boolean)) : [];
const defaultContent = {mission:"We work for animal welfare and community well-being through practical, compassionate initiatives.",vision:"Our vision is a society where every life is treated with dignity and care.",activities:[],gallery:[],events:[],videos:[]};
export default async function handler(event) {
  const method = event.httpMethod, path = (event.path || "").replace(/^.*?\/api/, "") || "/";
  if (method === "OPTIONS") return {statusCode:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"content-type,authorization","access-control-allow-methods":"GET,POST,PUT,OPTIONS"},body:""};
  if (path === "/health" && method === "GET") return json(200,{ok:true,service:"Sebhak Sangathan Foundation API"});
  if (path === "/content" && method === "GET") return json(200,{...defaultContent,...(await read("content",{}))});
  if (path === "/submit" && method === "POST") {
    const b = bodyOf(event), kind = cleanText(b.kind, 20);
    if (!["contact","volunteer","donation"].includes(kind)) return json(400,{error:"Invalid submission type."});
    const required = kind === "donation" ? ["name","amount","paymentReference","phone"] : kind === "volunteer" ? ["name","phone"] : ["name","message"];
    if (required.some(key => !cleanText(b[key], 300))) return json(400,{error:"Please complete all required fields."});
    if (kind === "donation" && (!Number.isFinite(Number(b.amount)) || Number(b.amount) <= 0)) return json(400,{error:"Enter a valid donation amount."});
    const data = Object.fromEntries(["name","phone","email","message","amount","paymentDate","paymentReference"].filter(k => b[k] !== undefined).map(k => [k,cleanText(b[k], k === "message" ? 2000 : 300)]));
    const item = {id:randomBytes(12).toString("hex"),kind,status:kind === "donation" ? "PENDING" : "NEW",createdAt:new Date().toISOString(),data};
    const all = await read("submissions",[]); all.unshift(item); await write("submissions",all.slice(0,5000));
    return json(201,{ok:true,message:kind === "donation" ? "Your details were received. The Foundation will verify the transfer before marking it verified." : "Thank you. Your submission has been received.",id:item.id});
  }
  if (path === "/admin/login" && method === "POST") {
    const configured = process.env.ADMIN_PASSWORD, pass = String(bodyOf(event).password || "");
    if (!configured || !secret() || pass.length !== configured.length) return json(401,{error:"Administrator access is not configured or the password is incorrect."});
    const a = Buffer.from(pass), b = Buffer.from(configured);
    if (!timingSafeEqual(a,b)) return json(401,{error:"Incorrect administrator password."});
    return json(200,{token:makeToken(),expiresIn:28800});
  }
  if (path.startsWith("/admin/")) {
    if (!valid(event)) return json(401,{error:"Your session has expired. Please sign in again."});
    if (path === "/admin/submissions" && method === "GET") return json(200,{items:await read("submissions",[])});
    if (path === "/admin/content" && method === "PUT") {
      const b = bodyOf(event);
      const content = {
        mission:cleanText(b.mission,3000), vision:cleanText(b.vision,3000),
        activities:cleanList(b.activities,[["title",120],["description",1000],["icon",12]]),
        gallery:cleanList(b.gallery,[["url",2000],["alt",200]]).filter(x => /^https:\/\//i.test(x.url)),
        events:cleanList(b.events,[["title",160],["date",40],["description",1000]]),
        videos:cleanList(b.videos,[["url",2000],["title",160]]).filter(x => /youtube\.com|youtu\.be/i.test(x.url))
      };
      await write("content",content); return json(200,{ok:true});
    }
    if (path === "/admin/submission" && method === "PUT") {
      const b = bodyOf(event), allowed = ["NEW","REVIEWED","PENDING","VERIFIED","REJECTED"];
      if (!allowed.includes(b.status)) return json(400,{error:"Invalid status."});
      const all = await read("submissions",[]), index = all.findIndex(item => item.id === b.id);
      if (index < 0) return json(404,{error:"Submission not found."});
      all[index].status = b.status; all[index].updatedAt = new Date().toISOString(); await write("submissions",all);
      return json(200,{ok:true,item:all[index]});
    }
  }
  return json(404,{error:"Not found."});
}