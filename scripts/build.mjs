import { cp, mkdir, rm } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const out = new URL("../dist/", import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of ["index.html","app.js","style.css","privacy.html"]) {
  await cp(new URL(file, root), new URL(file, out));
}
for (const dir of ["assets","admin"]) {
  await cp(new URL(dir, root), new URL(dir, out), { recursive: true });
}
console.log("Static site assembled in dist/; server functions remain outside publish output.");
