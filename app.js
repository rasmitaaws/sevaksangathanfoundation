const $ = (s) => document.querySelector(s);
$("#year").textContent = new Date().getFullYear();
$("#menu").addEventListener("click", () => $("#nav").classList.toggle("open"));

let language = "en";
$("#lang").addEventListener("click", () => {
  language = language === "en" ? "or" : "en";
  document.documentElement.lang = language;
  document.querySelectorAll("[data-en]").forEach(el => { el.textContent = el.dataset[language]; });
  $("#lang").textContent = language === "en" ? "ଓଡ଼ିଆ" : "English";
});
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function youtubeId(value) {
  try {
    const u = new URL(value);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).match(/[\w-]{11}/)?.[0] || "";
    return u.searchParams.get("v") || u.pathname.match(/\/embed\/([\w-]{11})/)?.[1] || "";
  } catch { return ""; }
}
function renderCards(selector, items, emptyText, render) {
  const node = $(selector); if (!node) return;
  node.innerHTML = items?.length ? items.map(render).join("") : '<p class="empty">' + esc(emptyText) + '</p>';
}
async function loadContent() {
  try {
    const response = await fetch("/api/content", {headers:{"accept":"application/json"}});
    if (!response.ok) return;
    const data = await response.json();
    if (data.mission) $("#mission").textContent = data.mission;
    if (data.vision) $("#vision").textContent = data.vision;
    if (Array.isArray(data.gallery) && data.gallery.length) {
      $("#galleryGrid").innerHTML = data.gallery.map(item => '<img loading="lazy" src="' + esc(item.url) + '" alt="' + esc(item.alt || "Foundation activity") + '">').join("");
    }
    renderCards("#activities", data.activities, "Our activity updates will be published here.", item =>
      '<article><span>' + esc(item.icon || "✦") + '</span><h3>' + esc(item.title) + '</h3><p>' + esc(item.description) + '</p></article>');
    renderCards("#eventGrid", data.events, "Updates will be posted here.", item =>
      '<article><span>📅</span><h3>' + esc(item.title) + '</h3><p>' + esc(item.date) + '</p><p>' + esc(item.description) + '</p></article>');
    renderCards("#videoGrid", data.videos, "Our YouTube videos will be listed here.", item => {
      const id = youtubeId(item.url);
      return id ? '<iframe class="video" loading="lazy" src="https://www.youtube-nocookie.com/embed/' + esc(id) + '" title="' + esc(item.title || "Foundation video") + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>' : "";
    });
  } catch (error) { console.warn("Public content could not be loaded", error); }
}
document.querySelectorAll("form[data-kind]").forEach(form => form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button"), output = form.querySelector(".form-result");
  button.disabled = true; output.textContent = "Sending…";
  const data = Object.fromEntries(new FormData(form)); data.kind = form.dataset.kind;
  try {
    const response = await fetch("/api/submit", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Unable to submit");
    output.textContent = result.message || "Thank you. Your details were received.";
    form.reset();
  } catch (error) { output.textContent = error.message + " You may contact the Foundation directly."; }
  finally { button.disabled = false; }
}));
loadContent();