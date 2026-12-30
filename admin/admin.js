const $ = selector => document.querySelector(selector);
let token = sessionStorage.getItem("ssf-admin-token") || "";
const api = async (path, options = {}) => {
 const response = await fetch("/api" + path,{...options,headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{}),...(options.headers||{})}});
 const result=await response.json();if(!response.ok)throw new Error(result.error||"Request failed");return result;
};
const safe=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function show(){$("#login").hidden=!!token;$("#dash").hidden=!token;if(token){refresh();loadEditor()}}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginMsg").textContent="Signing in…";try{const r=await api("/admin/login",{method:"POST",body:JSON.stringify({password:new FormData(e.target).get("password")})});token=r.token;sessionStorage.setItem("ssf-admin-token",token);$("#loginMsg").textContent="";show()}catch(x){$("#loginMsg").textContent=x.message}});
$("#logout").onclick=()=>{token="";sessionStorage.removeItem("ssf-admin-token");show()};
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("#dash>section").forEach(s=>s.hidden=true);$("#"+b.dataset.tab).hidden=false});
async function downloadReceipt(id,sendEmail){
 const result=await api("/admin/receipt",{method:"POST",body:JSON.stringify({id,sendEmail})});
 const bytes=Uint8Array.from(atob(result.pdf),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=result.filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 return result.email;
}
async function refresh(){
 try{
  const r=await api("/admin/submissions");
  $("#items").innerHTML=r.items.map(x=>'<article class="item"><b>'+safe(x.kind.toUpperCase())+' · '+safe(x.status)+'</b><br><small>'+safe(x.createdAt)+' · Ref: '+safe(x.id)+'</small><pre>'+safe(JSON.stringify(x.data,null,2))+'</pre><label>Update status <select data-id="'+safe(x.id)+'"><option '+(x.status==="NEW"?"selected":"")+'>NEW</option><option '+(x.status==="REVIEWED"?"selected":"")+'>REVIEWED</option><option '+(x.status==="PENDING"?"selected":"")+'>PENDING</option><option '+(x.status==="VERIFIED"?"selected":"")+'>VERIFIED</option><option '+(x.status==="REJECTED"?"selected":"")+'>REJECTED</option></select></label>'+(x.kind==="donation"&&x.status==="VERIFIED"?'<button data-receipt="'+safe(x.id)+'">Download PDF acknowledgement</button> <button data-email="'+safe(x.id)+'">Email PDF acknowledgement</button>':"")+'</article>').join("")||"<p>No submissions yet.</p>";
  $("#items").querySelectorAll("select").forEach(s=>s.onchange=async()=>{try{await api("/admin/submission",{method:"PUT",body:JSON.stringify({id:s.dataset.id,status:s.value})});$("#refreshMsg").textContent="Status updated.";refresh()}catch(e){$("#refreshMsg").textContent=e.message}});
  $("#items").querySelectorAll("[data-receipt]").forEach(b=>b.onclick=async()=>{try{await downloadReceipt(b.dataset.receipt,false);$("#refreshMsg").textContent="PDF acknowledgement downloaded. It is not a statutory 80G certificate."}catch(e){$("#refreshMsg").textContent=e.message}});
  $("#items").querySelectorAll("[data-email]").forEach(b=>b.onclick=async()=>{try{const mail=await downloadReceipt(b.dataset.email,true);$("#refreshMsg").textContent=mail.sent?"PDF downloaded and email sent.":("PDF downloaded; email not sent: "+mail.reason)}catch(e){$("#refreshMsg").textContent=e.message}});
 }catch(e){$("#items").textContent=e.message}
}
const lines=t=>t.split("\n").map(x=>x.trim()).filter(Boolean);
function parseRows(t,fields){return lines(t).map(line=>{const p=line.split("|").map(x=>x.trim());return Object.fromEntries(fields.map((f,i)=>[f,p[i]||""]))})}
async function loadEditor(){try{const d=await api("/content");$("#mission").value=d.mission||"";$("#vision").value=d.vision||"";$("#activities").value=(d.activities||[]).map(x=>[x.title,x.description,x.icon||""].join(" | ")).join("\n");$("#gallery").value=(d.gallery||[]).map(x=>[x.url,x.alt||""].join(" | ")).join("\n");$("#events").value=(d.events||[]).map(x=>[x.title,x.date,x.description].join(" | ")).join("\n");$("#videos").value=(d.videos||[]).map(x=>[x.url,x.title||""].join(" | ")).join("\n")}catch(e){$("#saveMsg").textContent=e.message}}
$("#refresh").onclick=refresh;
$("#uploadPhotos").onclick=async()=>{
 const files=[...$("#photoFiles").files];if(!files.length){$("#uploadMsg").textContent="Choose one or more photos first.";return}
 $("#uploadPhotos").disabled=true;let done=0;
 try{
  for(const file of files){
   if(file.size>4*1024*1024)throw new Error(file.name+" exceeds 4 MB.");
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file)});
   const r=await api("/admin/upload",{method:"POST",body:JSON.stringify({mime:file.type,data})});
   const current=$("#gallery").value.trim();$("#gallery").value=(current?current+"\n":"")+r.url+" | "+file.name;done++;
  }
  $("#uploadMsg").textContent=done+" photo(s) uploaded to site storage. Click Save website content to publish them in the gallery.";
 }catch(e){$("#uploadMsg").textContent=e.message}finally{$("#uploadPhotos").disabled=false}
};
$("#save").onclick=async()=>{
 $("#saveMsg").textContent="Saving…";
 const content={mission:$("#mission").value,vision:$("#vision").value,activities:parseRows($("#activities").value,["title","description","icon"]),gallery:parseRows($("#gallery").value,["url","alt"]),events:parseRows($("#events").value,["title","date","description"]),videos:parseRows($("#videos").value,["url","title"])};
 try{await api("/admin/content",{method:"PUT",body:JSON.stringify(content)});$("#saveMsg").textContent="Website content saved."}catch(e){$("#saveMsg").textContent=e.message}
};
show();