#!/usr/bin/env node
// data/songs.tsv -> src/data/songs.json, with checks. Run: npm run catalog
import fs from "node:fs";

const MOMENTS = fs.readFileSync("src/lib/moments.ts", "utf8").match(/type SongMoment =([^;]+);/)[1].match(/"[^"]+"/g).map((s) => s.slice(1, -1));
const [head, ...lines] = fs.readFileSync("data/songs.tsv", "utf8").trimEnd().split("\n");
const cols = head.split("\t");
const slug = (s) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

const bad = [];
const ids = new Map();
const videos = new Map();
const songs = lines.map((line, i) => {
  const r = Object.fromEntries(line.split("\t").map((v, k) => [cols[k], v]));
  const no = (why) => bad.push(`line ${i + 2}, ${r.title}: ${why}`);
  const moments = r.moments.split(",");
  const youtube = r.youtube.split(",");
  const [from, to] = r.age.split("-").map(Number);
  if (r.lang !== "de" && r.lang !== "en") no("lang must be de or en");
  for (const m of moments) if (!MOMENTS.includes(m)) no(`unknown moment "${m}"`);
  for (const v of youtube) {
    if (!/^[\w-]{11}$/.test(v)) no(`"${v}" is not a YouTube id`);
    if (videos.has(v)) no(`video ${v} is already used by ${videos.get(v)}`);
    videos.set(v, r.title);
  }
  if (!(from >= 0 && to >= from)) no("age must look like 0-6");
  if (!(r.energy >= 1 && r.energy <= 10)) no("energy must be 1 to 10");
  let id = slug(`${r.title} ${r.artist.split(/,|&| feat/)[0]}`) || youtube[0].toLowerCase();
  const n = (ids.get(id) ?? 0) + 1;
  ids.set(id, n);
  if (n > 1) id += `-${n}`;
  return { id, title: r.title, artist: r.artist, lang: r.lang, moments, age: [from, to], energy: +r.energy, pop: +r.pop, work: r.work || id, youtube, ...(r.sec ? { sec: +r.sec } : {}) };
});
if (bad.length) {
  console.error(bad.join("\n"));
  process.exit(1);
}
fs.mkdirSync("src/data", { recursive: true });
fs.writeFileSync("src/data/songs.json", `[\n${songs.map((s) => JSON.stringify(s)).join(",\n")}\n]\n`);
const count = (l) => songs.filter((s) => s.lang === l).length;
console.log(`${songs.length} songs (${count("de")} German, ${count("en")} English)`);
for (const m of MOMENTS) console.log(m.padEnd(10), ["de", "en"].map((l) => songs.filter((s) => s.lang === l && s.moments.includes(m)).length).join(" / "));
