const $ = selector => document.querySelector(selector);
let token = sessionStorage.getItem("ssf-admin-token") || "";
const api = async (path, options = {}) => {
  const response = await fetch("/api" + path, {...options,headers:{"content-type":"application/json",...(token ? {authorization:"Bearer " + token} : {}),...(options.headers || {})}});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
};
const safe = value => String(value ?? "").replace(/[&<>"']/g,c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function show() { $("#login").hidden = !!token; $("#dash").hidden = !token; if (token) { refresh(); loadEditor(); } }
$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault(); $("#loginMsg").textContent = "Signing in…";
  try {
    const result = await api("/admin/login",{method:"POST",body:JSON.stringify({password:new FormData(event.target).get("password")})});
    token = result.token; sessionStorage.setItem("ssf-admin-token",token); $("#loginMsg").textContent = ""; show();
  } catch (error) { $("#loginMsg").textContent = error.message; }
});
$("#logout").onclick = () => { token = ""; sessionStorage.removeItem("ssf-admin-token"); show(); };
document.querySelectorAll("[data-tab]").forEach(button => button.onclick = () => {
  document.querySelectorAll("#dash>section").forEach(section => section.hidden = true);
  $("#" + button.dataset.tab).hidden = false;
});
async function refresh() {
  try {
    const result = await api("/admin/submissions");
    $("#items").innerHTML = result.items.map(item => '<article class="item"><b>' + safe(item.kind.toUpperCase()) + ' · ' + safe(item.status) + '</b><br><small>' + safe(item.createdAt) + ' · Ref: ' + safe(item.id) + '</small><pre>' + safe(JSON.stringify(item.data,null,2)) + '</pre><label>Update status <select data-id="' + safe(item.id) + '"><option ' + (item.status==="NEW"?"selected":"") + '>NEW</option><option ' + (item.status==="REVIEWED"?"selected":"") + '>REVIEWED</option><option ' + (item.status==="PENDING"?"selected":"") + '>PENDING</option><option ' + (item.status==="VERIFIED"?"selected":"") + '>VERIFIED</option><option ' + (item.status==="REJECTED"?"selected":"") + '>REJECTED</option></select></label></article>').join("") || "<p>No submissions yet.</p>";
    $("#items").querySelectorAll("select").forEach(select => select.onchange = async () => {
      try { await api("/admin/submission",{method:"PUT",body:JSON.stringify({id:select.dataset.id,status:select.value})}); $("#refreshMsg").textContent = "Status updated."; }
      catch (error) { $("#refreshMsg").textContent = error.message; }
    });
  } catch (error) { $("#items").textContent = error.message; }
}
const lines = text => text.split("\n").map(x => x.trim()).filter(Boolean);
function parseRows(text, fields) {
  return lines(text).map(line => { const parts = line.split("|").map(x => x.trim()); return Object.fromEntries(fields.map((field,index) => [field,parts[index] || ""])); });
}
async function loadEditor() {
  try {
    const data = await api("/content");
    $("#mission").value = data.mission || ""; $("#vision").value = data.vision || "";
    $("#activities").value = (data.activities || []).map(x => [x.title,x.description,x.icon || ""].join(" | ")).join("\n");
    $("#gallery").value = (data.gallery || []).map(x => [x.url,x.alt || ""].join(" | ")).join("\n");
    $("#events").value = (data.events || []).map(x => [x.title,x.date,x.description].join(" | ")).join("\n");
    $("#videos").value = (data.videos || []).map(x => [x.url,x.title || ""].join(" | ")).join("\n");
  } catch (error) { $("#saveMsg").textContent = error.message; }
}
$("#refresh").onclick = refresh;
$("#save").onclick = async () => {
  $("#saveMsg").textContent = "Saving…";
  const content = {
    mission:$("#mission").value,vision:$("#vision").value,
    activities:parseRows($("#activities").value,["title","description","icon"]),
    gallery:parseRows($("#gallery").value,["url","alt"]),
    events:parseRows($("#events").value,["title","date","description"]),
    videos:parseRows($("#videos").value,["url","title"])
  };
  try { await api("/admin/content",{method:"PUT",body:JSON.stringify(content)}); $("#saveMsg").textContent = "Website content saved."; }
  catch (error) { $("#saveMsg").textContent = error.message; }
};
show();