#!/usr/bin/env node
// Drives the real pages in Chromium against a simulated YouTube player that runs 5x faster.
//
// Run: npm run build && npx next start -p 3210 &   then   npm test
// Scenarios run side by side; name some to run only those: node tests/engine.mjs start sleep
import { createRequire } from "node:module";
import { stub } from "./youtube-stub.mjs";
import songs from "../src/data/songs.json" with { type: "json" };
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const AT_ONCE = 4;
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const PHONE = { width: 390, height: 844 };
const SETTINGS = { consent: true, langs: ["en"], age: "kita", volume: 100, sleepMin: 30, tidyMin: 5, fade: 4, trim: true };

const ownStops = songs.filter((s) => s.moments[0] === "freeze").map((s) => s.title);

const scenarios = {};
const browser = await chromium.launch();

async function open({ path = "/en", ua, viewport = { width: 1280, height: 860 }, settings = {}, store = {}, needTap, refuse, slow, len, ready = true } = {}) {
  const ctx = await browser.newContext({ viewport, locale: "en-GB", ...(ua ? { userAgent: ua } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.errors = [];
  page.requests = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("request", (r) => page.requests.push(r.url()));
  await page.addInitScript(
    ([s, more, needTap, len, refuse, slow]) => {
      Object.assign(window, { __needTap: needTap, __len: len, __refuse: refuse, __slow: slow });
      if (sessionStorage.seen) return; // only before the first page
      sessionStorage.seen = "1";
      if (s) localStorage.setItem("kidsify.settings", JSON.stringify(s));
      for (const [k, v] of Object.entries(more)) localStorage.setItem(`kidsify.${k}`, JSON.stringify(v));
    },
    [ready ? { ...SETTINGS, ...settings } : null, store, needTap, len, refuse, slow],
  );
  await page.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: stub }));
  await page.goto(BASE + path);
  const b = (name) => page.getByRole("button", { name, exact: true });
  return {
    ctx,
    page,
    b,
    tile: (m) => page.locator(`.moments [data-moment=${m}]`),
    status: (s, ms = 12000) => page.waitForSelector(`.player[data-status=${s}]`, { timeout: ms }),
    index: () => page.evaluate(() => Number(document.querySelector(".player")?.dataset.index ?? -1)),
    until: (i, ms = 40000) => page.waitForFunction((i) => Number(document.querySelector(".player")?.dataset.index) >= i, i, { timeout: ms }),
    title: () => page.locator("[data-now]").textContent(),
    list: () => page.locator(".upnext b").allTextContents(),
    loud: () => page.evaluate(() => Math.max(0, ...(window.__log?.at(-1)?.v ?? [0]))),
    saved: (k) => page.evaluate((k) => JSON.parse(localStorage.getItem(`kidsify.${k}`)), k),
    pass: async () => {
      const [a, c] = (await page.locator("[data-gate]").getAttribute("data-gate")).split("x");
      for (const d of String(a * c)) await b(d).click();
    },
  };
}
const now = (page) => page.evaluate(() => performance.now());
const silence = (page, from) =>
  page.evaluate((from) => {
    let worst = 0, start = null;
    for (const s of window.__log.filter((x) => x.t >= from)) {
      const loud = s.v.some((v) => v > 5);
      if (!loud) start ??= s.t; else if (start !== null) { worst = Math.max(worst, s.t - start); start = null; }
    }
    if (start !== null) worst = Math.max(worst, window.__log.at(-1).t - start);
    return Math.round(worst);
  }, from);
/** Is anything lying on the video, or is it smaller than YouTube allows? */
const video = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.tile[data-live="true"]');
    const r = el.getBoundingClientRect();
    const spots = [[0.1, 0.1], [0.5, 0.5], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]];
    const free = spots.every(([x, y]) => {
      const hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
      // a dialog makes the page behind it inert, so ask for its place instead
      return el.contains(hit) || document.querySelector("dialog[open]");
    });
    const d = document.querySelector("dialog[open]")?.getBoundingClientRect();
    const apart = !d || d.left >= r.right || d.right <= r.left || d.top >= r.bottom || d.bottom <= r.top;
    return { ok: free && apart && r.width >= 200 && r.height >= 200, w: r.width, h: r.height, free, apart };
  });

scenarios.start = async (check) => { // ---------- the first visit ----------
  const { ctx, page, b, tile, status, title, pass, saved, loud } = await open({ ready: false, viewport: PHONE, path: "/de" });
  check("24 moments, favourites and surprise", (await page.locator(".moments .moment").count()) === 26, `${await page.locator(".moments .moment").count()}`);
  const size = await tile("party").boundingBox();
  check("pictures are big enough for small fingers", size.width >= 100, `${Math.round(size.width)} px`);
  await tile("party").click();
  await page.getByRole("dialog").waitFor();
  check("parents are asked before the first song", (await page.locator(".player").count()) === 0);
  await page.getByRole("radio", { name: "Beides" }).click();
  await page.getByRole("radio", { name: "6–9" }).click();
  await b("Einverstanden").click();
  const q = await page.locator("[data-gate]").getAttribute("data-gate");
  await b("1").click();
  await b("1").click();
  check("a wrong answer brings a new sum", (await page.locator("[data-gate]").count()) === 1 && (await page.getByText("Leider nicht").count()) === 1, q);
  check("nothing from YouTube or Google before the yes", !page.requests.some((u) => /youtube|google|ytimg/.test(u)));
  await pass();
  await status("playing");
  check("then the music plays", !!(await title()) && (await loud()) === 100);
  const s = await saved("settings");
  check("the answers are remembered", s.consent && s.age === "school" && s.langs.length === 2, JSON.stringify(s));
  await b("Zurück").click();
  await tile("animals").click();
  await status("playing");
  check("the next picture plays at one tap", true);
  check("own requests only go to our server and YouTube", page.requests.every((u) => u.startsWith(BASE) || u.startsWith("https://www.youtube.com/iframe_api") || u.startsWith("data:")), page.requests.find((u) => !u.startsWith(BASE)));
  check("nothing is reported anywhere", !page.requests.some((u) => /events|track|analytics|collect/.test(u)));
  return ctx;
};

scenarios.playback = async (check) => { // ---------- song after song ----------
  const { ctx, page, b, tile, status, index, until, loud, list, title } = await open();
  await tile("classics").click();
  await status("playing");
  const t0 = await now(page);
  const first = await title();
  const coming = await list();
  await until(1);
  check("the song that was announced comes next", (await title()) === coming[0], `${await title()} / ${coming[0]}`);
  await page.waitForTimeout(1800);
  const gap = await silence(page, t0 + 100);
  check("no silence between songs", gap < 120, `${gap} ms`);
  const power = await page.evaluate((t0) => {
    const both = window.__log.filter((s) => s.t > t0 && s.v.every((v) => v > 0)).map((s) => Math.hypot(...s.v));
    return { n: both.length, min: Math.min(...both), max: Math.max(...both) };
  }, t0);
  check("crossfade keeps equal power", power.n > 25 && power.min > 88 && power.max < 112, JSON.stringify(power));
  await b("Next song").click();
  await until(2, 4000);
  check("next song", true);
  await page.waitForTimeout(3000);
  await b("Once more from the start").click();
  const pos = await page.evaluate(() => Math.min(...window.__decks.filter((d) => d.st === 1).map((d) => d.getCurrentTime() - window.__from[d.id])));
  check("once more from the start", pos >= 0 && pos < 3 && (await index()) === 2, `${pos.toFixed(1)} s`);
  await b("Pause").click();
  await page.waitForTimeout(400);
  check("pause silences everything", (await loud()) === 0);
  await b("Play").click();
  await page.waitForTimeout(400);
  check("and play goes on", (await loud()) === 100 && (await index()) === 2);
  const pick = (await list())[3];
  await page.locator(".upnext button").nth(3).click();
  await page.waitForFunction((t) => document.querySelector("[data-now]").textContent === t, pick, { timeout: 6000 });
  check("a tap in the list plays that song", first !== pick);
  await page.waitForTimeout(2000); // the crossfade is over, one video is left
  await page.evaluate(() => window.__decks.find((d) => d.st === 1).pauseVideo());
  await status("paused", 3000);
  check("a tap on the video itself pauses", true);
  await b("Play").click();
  await status("playing", 3000);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1500);
  check("arrow key: next song", (await title()) !== pick);
  await b("Back").click();
  await page.waitForTimeout(300);
  check("back stops the music and shows the pictures", (await page.evaluate(() => window.__decks.length)) === 0 && (await tile("party").isVisible()));
  return ctx;
};

scenarios.hang = async (check) => { // ---------- YouTube never delivers, until it is asked again ----------
  const { ctx, page, tile, status, index } = await open();
  await page.evaluate(() => (window.__hangNext = 1));
  await tile("animals").click();
  await status("playing", 12000);
  check("a first song that hangs is asked for again", (await index()) === 0 && (await page.evaluate(() => Object.values(window.__asked).length)) === 1);
  await page.evaluate(() => (window.__hangNext = 1)); // the one that waits behind it
  await page.waitForFunction(() => window.__hangNext === 0, null, { timeout: 5000 });
  await page.waitForTimeout(9000);
  check("and so is the next one", (await page.evaluate(() => window.__decks.map((d) => d.st).sort().join())) === "1,2");
  return ctx;
};

scenarios.trouble = async (check) => { // ---------- when YouTube makes trouble ----------
  const { ctx, page, tile, status, until, index } = await open();
  await tile("animals").click();
  await status("playing");
  // the waiting song breaks, then a song hangs
  await page.evaluate(() => {
    window.__blockAll = true;
    setTimeout(() => (window.__blockAll = false), 1200);
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await until(1, 15000);
  await status("playing", 15000);
  check("broken videos are skipped", (await index()) >= 1);
  const at = await index();
  await page.evaluate(() => window.__decks.find((d) => d.st === 1 && d.vol > 0).stall());
  await until(at + 1, 15000);
  check("a video that hangs is left behind", true);
  await ctx.close();

  const blocked = await open({ needTap: true });
  await blocked.tile("party").click();
  await blocked.status("blocked");
  check("a browser that wants a tap gets one", await blocked.page.getByText("Tap the big button").isVisible());
  await blocked.page.evaluate(() => (window.__needTap = false));
  await blocked.b("Play").click({ force: true }); // it pulses, so it never "stands still"
  await blocked.status("playing");
  check("and then it plays", true);
  await blocked.ctx.close();

  // YouTube often says no to a video at first and plays it when asked again
  const refused = await open({ refuse: 3 });
  await refused.tile("animals").click();
  await refused.page.waitForSelector("[data-now]");
  const planned = await refused.title();
  await refused.status("playing", 15000);
  check("the first song is asked for again, not skipped", (await refused.index()) === 0 && (await refused.title()) === planned);
  await refused.until(1, 60000);
  check("and so is the next one", (await refused.index()) === 1);
  await refused.ctx.close();

  // impatient fingers: every tap counts, also while a song is still loading
  const quick = await open();
  await quick.tile("animals").click();
  await quick.status("playing");
  for (let i = 0; i < 3; i++) await quick.page.keyboard.press("ArrowRight");
  await quick.until(3, 6000);
  await quick.status("playing");
  check("three quick taps skip three songs", (await quick.index()) === 3, String(await quick.index()));
  await quick.ctx.close();

  // slow internet or an ad: nothing plays for a long time, and nobody says why
  const slow = await open({ slow: 11000 });
  await slow.tile("animals").click();
  await slow.page.waitForSelector("[data-now]");
  const wanted = await slow.title();
  await slow.status("playing", 20000);
  check("a slow first song is waited for", (await slow.index()) === 0 && (await slow.title()) === wanted);
  await slow.ctx.close();

  const gone = await open();
  await gone.page.route("**/api/set", (r) => r.fulfill({ status: 500, body: "{}" }));
  await gone.tile("party").click();
  await gone.page.getByText("That didn’t work").waitFor();
  check("a server error is explained", true);
  await gone.page.unroute("**/api/set");
  await gone.tile("party").click();
  await gone.status("playing");
  check("and the next try works", true);
  return gone.ctx;
};

/** Songs in the middle of the test library that start late and end early, by YouTube ID. */
const CUTS = Object.fromEntries(songs.flatMap((s) => Object.entries(s.cuts ?? {})));

scenarios.bar = async (check) => { // ---------- moving within a song ----------
  const { ctx, page, b, tile, status, index } = await open({ viewport: PHONE, settings: { trim: false } });
  await tile("classics").click();
  await status("playing");
  const bar = page.getByRole("slider", { name: "Position in the song" });
  await page.waitForFunction(() => document.querySelector(".seek").getAttribute("aria-disabled") === "false");
  const box = await bar.boundingBox();
  const x = (part) => box.x + 24 + (box.width - 48) * part;
  const y = box.y + box.height / 2;
  const at = () => page.evaluate(() => window.__decks.find((d) => d.st === 1 || d.vol === 100)?.getCurrentTime());
  const playing = () => page.evaluate(() => window.__decks.find((d) => d.st === 1)?.getCurrentTime());
  check("the bar is big enough for small fingers", box.height >= 48, `${box.height}`);
  await page.mouse.move(x(0.05), y);
  await page.mouse.down();
  await page.mouse.move(x(0.3), y, { steps: 4 });
  await page.mouse.move(x(0.6), y, { steps: 4 });
  check("the time shows while a finger holds it", /^(0:5[89]|1:00)$/.test(await page.locator(".seek-tip").textContent()), await page.locator(".seek-tip").textContent());
  check("the song goes on until it lets go", (await playing()) < 40);
  await page.mouse.up();
  await page.waitForTimeout(100);
  let p = await playing();
  check("then it goes on from there", p > 57 && p < 64 && !(await page.locator(".seek-tip").count()), `${p}`);
  await page.mouse.click(x(0.2), y);
  await page.waitForTimeout(100);
  p = await playing();
  check("a tap on the bar works too", p > 18 && p < 24, `${p}`);
  const v = await video(page);
  check("the bar doesn't touch the video", v.ok, JSON.stringify(v));
  await bar.focus();
  await page.keyboard.press("PageUp");
  await page.waitForTimeout(50);
  p = await playing();
  check("and the keyboard", p > 32 && (await index()) === 0, `${p}`);
  await b("Pause").click();
  await page.waitForTimeout(200);
  await page.mouse.click(x(0.5), y);
  await page.waitForTimeout(400);
  check("a paused song stays paused", (await playing()) === undefined && (await page.locator(".player").getAttribute("data-status")) === "paused" && Math.abs((await at()) - 49) < 3, `${await at()}`);
  await b("Play").click();
  await status("playing");
  // back again shortly before the end: the next song must not come
  await page.mouse.click(x(0.75), y);
  await page.waitForTimeout(300);
  await page.mouse.click(x(0.1), y);
  await page.waitForTimeout(2500);
  check("moving back keeps the song", (await index()) === 0);
  // YouTube doesn't deliver the new place
  const thumb = page.locator(".seek-thumb");
  const before = await playing();
  await page.evaluate(() => (window.__stuck = true));
  await page.mouse.click(x(0.8), y);
  await page.waitForTimeout(1500);
  check("it shows that the new place is still loading", (await thumb.getAttribute("data-wait")) === "true" && (await playing()) === undefined);
  await page.waitForTimeout(4400);
  p = await playing();
  check("a place that doesn't load is taken back", p >= before && p < before + 14 && (await index()) === 0 && (await thumb.getAttribute("data-wait")) === "false", `${before} ${p}`);
  await page.evaluate(() => (window.__stuck = false));
  await page.mouse.click(x(0.99), y);
  await page.waitForFunction(() => document.querySelector(".player").dataset.index === "1", null, { timeout: 5000 });
  check("moving to the end brings the next song", true);
  return ctx;
};

scenarios.cuts = async (check) => { // ---------- the music starts right away ----------
  const known = Object.values(CUTS).filter(([from]) => from > 1).length;
  check("many starts are known", known > 700, `${known}`);
  const { ctx, page, b, tile, status, pass, saved, title } = await open({ viewport: PHONE, settings: { langs: ["en"] } });
  await tile("hits").click();
  await status("playing");
  const loaded = () => page.evaluate(() => window.__from);
  await page.waitForFunction(() => Object.keys(window.__from).length >= 2);
  const from = await loaded();
  check("songs start where the music starts", Object.entries(from).every(([id, s]) => s === (CUTS[id]?.[0] ?? 0)) && Object.values(from).some((s) => s > 1), JSON.stringify(from));
  await page.waitForTimeout(300);
  const held = await page.evaluate(() => window.__decks.find((d) => d.st === 2)?.getCurrentTime());
  check("the next one waits there, too", held === Object.values(from)[1], `${held}`);
  const shown = await page.locator(".seek").getAttribute("aria-valuenow");
  const real = await page.evaluate(() => window.__decks.find((d) => d.st === 1).getCurrentTime());
  check("the bar counts from there", Math.abs(real - Object.values(from)[0] - Number(shown)) < 5, `${shown} / ${real}`);
  await b("Once more from the start").click();
  await page.waitForTimeout(60);
  const again = await page.evaluate(() => window.__decks.find((d) => d.st === 1).getCurrentTime());
  check("once more: from there as well", again >= Object.values(from)[0] && again < Object.values(from)[0] + 2, `${again}`);
  // the parents know better
  await page.waitForTimeout(4000);
  const song = await title();
  await b("For parents").click();
  await pass();
  await b("Start here from now on").click();
  const mark = Object.entries(await saved("starts"))[0];
  check("parents can say where a song starts", mark[1] > 15 && (await page.getByText("Got it: this song now starts at").isVisible()), JSON.stringify(mark));
  await page.keyboard.press("Escape");
  await b("Back").click();
  await tile("hits").click();
  await status("playing");
  check("and next time it does", (await title()) === song && (await loaded())[mark[0]] === mark[1], `${(await loaded())[mark[0]]}`);
  await b("For parents").click();
  await pass();
  await b("Start here from now on").click();
  await b("Undo").click();
  check("undo forgets it", Object.keys(await saved("starts")).length === 0);
  await page.getByRole("switch", { name: "Skip greetings and logos" }).click();
  await page.keyboard.press("Escape");
  await b("Back").click();
  await tile("hits").click();
  await status("playing");
  check("the whole thing can be turned off", Object.values(await loaded())[0] === 0, JSON.stringify(await loaded()));
  await ctx.close();

  // a song whose end is known: "subscribe" is never heard
  const s = songs.find((x) => x.lang === "en" && x.cuts?.[x.youtube[0]]?.[1] > 90 && x.cuts[x.youtube[0]][1] < 200);
  const [, to] = s.cuts[s.youtube[0]];
  const end = await open({ len: to + 60, settings: { fade: 0 }, path: `/en?m=${s.moments[0]}&song=${s.id}` });
  await end.status("playing");
  await end.page.waitForFunction(() => window.__decks.some((d) => d.st === 2)); // the next one is ready
  await end.page.evaluate((t) => window.__decks.find((d) => d.st === 1).seekTo(t), to - 8);
  const left = await end.page.evaluate(
    () =>
      new Promise((done) => {
        const live = window.__decks.find((d) => d.st === 1);
        let last = 0;
        const id = setInterval(() => {
          if (live.st === 1) return void (last = live.getCurrentTime());
          clearInterval(id);
          done(last);
        }, 10);
      }),
  );
  check("songs end where the music ends", Math.abs(left - to) < 2.5, `${left} / ${to}`);
  return end.ctx;
};

scenarios.blend = async (check) => { // ---------- how songs change ----------
  const { ctx, page, tile, status, until, saved } = await open({ viewport: PHONE, settings: { trim: false, fade: 2 } });
  const button = page.locator(".fade-button");
  const long = (from) =>
    page.evaluate((from) => {
      const both = window.__log.filter((s) => s.t > from && s.v.length === 2 && s.v.every((v) => v > 0));
      return both.length ? both.at(-1).t - both[0].t : 0;
    }, from);
  await tile("classics").click();
  await status("playing");
  check("the button says how long", (await button.textContent()) === "Blend2 s", await button.textContent());
  let t = await now(page);
  await until(1);
  await page.waitForTimeout(2600);
  let d = await long(t);
  check("two seconds", d > 1600 && d < 2300, `${d}`);
  await button.click();
  await button.click();
  check("a tap chooses the next length", (await button.textContent()) === "Blend8 s" && (await saved("settings")).fade === 8, await button.textContent());
  t = await now(page);
  await until(2);
  const began = await now(page);
  await page.waitForTimeout(3000);
  const middle = await page.evaluate(() => window.__log.at(-1).v);
  check("eight seconds: after three both are heard", middle.every((v) => v > 20), middle.join());
  await page.waitForTimeout(5600);
  d = await long(t);
  check("after eight only one", d > 7000 && d < 8600 && (await page.evaluate(() => window.__log.at(-1).v.filter((v) => v > 0).length)) === 1, `${d}, ${Math.round((await now(page)) - began)}`);
  await button.click();
  check("then it can be turned off", (await button.textContent()) === "BlendOff");
  t = await now(page);
  await page.keyboard.press("ArrowRight");
  await until(3);
  await page.waitForTimeout(600);
  d = await long(t);
  check("off: one song, then the other", d < 150, `${d}`);
  return ctx;
};

scenarios.long = async (check) => { // ---------- very long videos ----------
  // the songs' real ends don't fit a pretended length
  const { ctx, page, tile, status, until } = await open({ len: 1200, settings: { trim: false } });
  await tile("classics").click();
  await status("playing");
  await page.evaluate(() => window.__decks.find((d) => d.st === 1).seekTo(352));
  await until(1, 8000);
  check("a 20 minute video ends after six", true);
  await ctx.close();
  const night = await open({ len: 1200, settings: { trim: false } });
  await night.tile("sleep").click();
  await night.status("playing");
  await night.page.evaluate(() => window.__decks.find((d) => d.st === 1).seekTo(352));
  await night.page.waitForTimeout(5000);
  check("but not for falling asleep", (await night.index()) === 0);
  return night.ctx;
};

scenarios.refill = async (check) => { // ---------- the list never runs out ----------
  const { ctx, page, tile, status } = await open({ settings: { langs: ["de"] } });
  await tile("potty").click();
  await status("playing");
  const sent = [];
  page.on("request", (r) => r.url().endsWith("/api/set") && sent.push(JSON.parse(r.postData())));
  for (let i = 0; i < 21; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(780);
  }
  check("new songs are fetched in time", sent.length >= 1 && (await page.locator(".upnext li").count()) >= 6, `${sent.length} requests`);
  check("without the ones that are in the list", sent[0].exclude.length >= 20);
  check("only German songs, as set", sent[0].wish.langs.join() === "de" && sent[0].wish.age === "kita");
  return ctx;
};

scenarios.freeze = async (check) => { // ---------- freeze dance ----------
  const { ctx, page, tile, status, loud } = await open({ viewport: PHONE });
  await tile("freeze").click();
  await status("playing");
  check("it is on for the freeze dance", await page.getByRole("switch", { name: "Freeze dance" }).isChecked());
  // songs that are freeze dances themselves have their own stops
  for (let i = 0; i < 8; i++) {
    const now = await page.locator("[data-now]").textContent();
    if (!ownStops.some((title) => now.includes(title))) break;
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((was) => document.querySelector("[data-now]").textContent !== was, now);
  }
  const before = await page.locator(".dance p").textContent();
  await page.waitForSelector(".player[data-status=frozen]", { timeout: 45000 });
  await page.waitForTimeout(100);
  check("the music stops", (await loud()) === 0 && (await page.getByText("Freeze!").isVisible()));
  const v = await video(page);
  check("the big word does not cover the video", v.ok, JSON.stringify(v));
  await page.waitForSelector(".player[data-status=playing]", { timeout: 8000 });
  await page.waitForTimeout(100);
  check("and goes on by itself", (await loud()) === 100);
  check("with another animal to dance like", (await page.locator(".dance p").textContent()) !== before);
  await page.getByRole("switch", { name: "Freeze dance" }).click();
  check("it can be switched off", !(await page.getByRole("switch", { name: "Freeze dance" }).isChecked()));
  return ctx;
};

/** Lets the seconds of the page run faster. */
const hurry = (page, times) =>
  page.addInitScript((times) => {
    const real = window.setInterval;
    window.setInterval = (fn, ms, ...a) => real(fn, ms === 1000 ? ms / times : ms, ...a);
  }, times);

scenarios.toys = async (check) => { // ---------- band, drawing board, stickers ----------
  const { ctx, page, tile, status, b, saved } = await open({ viewport: PHONE, store: { stickers: ["rocket"] } });
  await page.addInitScript(() => {
    // counts the sounds, and lets the freeze dance stop much sooner
    window.__sounds = 0;
    for (const C of [OscillatorNode, AudioBufferSourceNode]) {
      const start = C.prototype.start;
      C.prototype.start = function (...a) {
        window.__sounds++;
        return start.apply(this, a);
      };
    }
    const [every, later] = [window.setInterval, window.setTimeout];
    window.setInterval = (fn, ms, ...a) => every(fn, ms === 200 ? 20 : ms, ...a);
    window.setTimeout = (fn, ms, ...a) => later(fn, ms > 3400 && ms < 6100 ? ms / 10 : ms, ...a);
  });
  await page.reload();
  await tile("party").click();
  await status("playing");
  await page.getByRole("switch", { name: "Freeze dance" }).click();
  await page.getByRole("radio", { name: "Band" }).click();
  const instruments = page.locator("[data-instrument]");
  const quiet = [];
  for (let i = 0; i < (await instruments.count()); i++) {
    const was = await page.evaluate(() => window.__sounds);
    await instruments.nth(i).click();
    if ((await page.evaluate(() => window.__sounds)) === was) quiet.push(i);
  }
  check("eight instruments, and each one sounds", (await instruments.count()) === 8 && !quiet.length, `silent: ${quiet}`);
  check("the bear dances along", (await page.locator(".mascot-fly").count()) > 0);
  await page.getByRole("radio", { name: "Draw" }).click();
  const paper = page.locator(".paper > canvas");
  const ink = () => paper.evaluate((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.reduce((n, v, i) => n + (i % 4 === 3 && v > 0 ? 1 : 0), 0));
  const r = await paper.boundingBox();
  check("paper fits beside the video", r.width > 300 && (await video(page)).ok && r.y + r.height < PHONE.height, `${Math.round(r.y + r.height)}`);
  await page.mouse.move(r.x + 30, r.y + 40);
  await page.mouse.down();
  await page.mouse.move(r.x + 250, r.y + 120, { steps: 12 });
  await page.mouse.up();
  const line = await ink();
  check("a finger draws", line > 5000, `${line}`);
  await b("Stamp").first().click();
  await page.mouse.click(r.x + 80, r.y + 170);
  await page.waitForFunction((n) => document.querySelector(".paper > canvas").getContext("2d").getImageData(0, 0, 960, 640).data.filter((v, i) => i % 4 === 3 && v > 0).length > n, line);
  check("stickers are stamps", true);
  await page.getByRole("radio", { name: "Songs" }).click();
  await page.getByRole("radio", { name: "Draw" }).click();
  check("the picture stays while the songs are open", (await ink()) > line);
  await b("New sheet").click();
  check("and a new sheet is empty", (await ink()) === 0);
  await page.locator(".new-sticker").waitFor({ timeout: 30000 });
  await page.waitForTimeout(2000);
  check("five stops bring one sticker", (await saved("stickers")).length === 2, JSON.stringify(await saved("stickers")));
  await b("Back").click();
  await tile("potty").click();
  await status("playing");
  check("the drawing board is still chosen", await page.getByRole("radio", { name: "Draw" }).isChecked());
  await b("Done!").click();
  check("the potty brings a sticker, once", (await saved("stickers")).length === 3 && (await b("Well done!").isDisabled()));
  await b("Back").click();
  await b("My stickers: 3").click();
  check("the book shows them", (await page.locator(".stickers > li").count()) === 36 && (await page.locator(".stickers button").count()) === 3);
  await b("Close").click();
  await tile("sleep").click();
  await status("playing");
  check("no toys at bedtime", (await page.locator(".corner-tabs, .paper").count()) === 0 && (await page.locator(".upnext li").first().isVisible()));
  return ctx;
};

scenarios.bear = async (check) => { // ---------- dress the bear ----------
  const { ctx, page, tile, status, b, saved } = await open({ viewport: PHONE });
  await b("Dress the bear").click();
  await b("Crown").click();
  await b("Sunglasses").click();
  await b("Mint").click();
  await b("Top hat").click();
  await b("Close").click();
  const wear = await saved("outfit");
  check("one hat, glasses, a colour", wear.hat === "tophat" && wear.specs === "sunglasses" && wear.fur === "mint", JSON.stringify(wear));
  await page.reload();
  await tile("party").click();
  await status("playing");
  check("it wears them in the player too", (await page.locator(".stage .bear-hat, .stage .bear-specs").count()) === 2);
  await b("Tickle the bear").click();
  check("a tap makes it jump", (await page.locator(".mascot-fly").count()) === 1);
  await b("Back").click();
  await b("Dress the bear").click();
  await b("Top hat").click();
  check("the same tap takes the hat off", (await saved("outfit")).hat === null);
  return ctx;
};

scenarios.hits = async (check) => { // ---------- the most watched songs ----------
  const { ctx, page, status, title, b, list } = await open();
  const views = new Map(songs.filter((s) => s.lang === "en").map((s) => [s.id, s.views ?? 0]));
  const ask = async (moment, langs, more = {}) => (await (await page.request.post(`${BASE}/api/set`, { data: { wish: { moment, langs, age: "kita" }, ...more } })).json()).cues;
  const top = await ask("hits", ["en"]);
  check("the hit parade is in the real order", top.length > 8 && top.every((c, i) => !i || views.get(c.id) <= views.get(top[i - 1].id)) && top[0].place === 1, top.slice(0, 3).map((c) => c.title).join(", "));
  const strip = await page.locator(".hit-title").allTextContents();
  check("ten of them are on the start screen", strip.length === 10 && strip[0] === top[0].title);
  await page.locator(".hit").nth(2).click();
  await status("playing");
  check("a tap starts with that one", (await title()) === strip[2] && (await page.getByText("Number 3", { exact: true }).isVisible()));
  check("and number one follows", (await list())[0] === strip[0], (await list())[0]);
  await b("Back").click();
  const slack = 10; // a little chance and variety are allowed, but not a song hardly anybody knows
  const low = [];
  for (const lang of ["de", "en"])
    for (const m of ["party", "eat", "animals", "move", "learn", "movie", "wheels"]) {
      const own = songs.filter((s) => s.lang === lang && s.moments[0] === m && s.age[0] <= 5 && s.age[1] >= 3).sort((a, b) => b.pop - a.pop);
      const [first] = await ask(m, [lang]);
      if (songs.find((s) => s.id === first.id).pop < own[0].pop - slack) low.push(`${lang} ${m}: ${first.title}`);
    }
  check("every category starts with one of its most watched songs", !low.length, low.join(" | "));
  await page.goto(`${BASE}/en/songs/hits`);
  const lists = await page.locator(".song-list").evaluateAll((all) => all.map((l) => l.querySelectorAll("li").length));
  check("the list has 100 songs in each language and names its sources", lists.join() === "100,100" && (await page.getByRole("link", { name: "Return YouTube Dislike" }).isVisible()), lists.join());
  return ctx;
};

scenarios.smooth = async (check) => { // ---------- speed ----------
  const { ctx, page, tile, status } = await open({ viewport: PHONE });
  await tile("party").click();
  await status("playing");
  await page.waitForTimeout(3500);
  const work = await page.evaluate(
    () =>
      new Promise((done) => {
        const seen = [];
        const watch = new MutationObserver((all) => {
          for (const { target } of all) {
            const el = target.nodeType === 1 ? target : target.parentElement;
            if (!el?.closest(".song-bar")) seen.push(el?.className?.baseVal ?? el?.className);
          }
        });
        watch.observe(document.querySelector(".player"), { subtree: true, childList: true, attributes: true, characterData: true });
        setTimeout(() => done(seen), 2000);
      }),
  );
  check("while a song plays only the progress bar changes", !work.length, [...new Set(work)].join());
  const glass = () => page.locator(".dock-play").evaluate((e) => getComputedStyle(e).backdropFilter);
  check("a fast device keeps the glass", (await glass()) !== "none");
  await page.addInitScript(() => {
    // a slow device: 20 pictures a second
    window.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 50);
    window.cancelAnimationFrame = clearTimeout;
  });
  await page.reload();
  await tile("party").click();
  await status("playing");
  await page.waitForSelector("html[data-lite=true]", { timeout: 9000 });
  check("a slow one gets simple glass", (await glass()) === "none");
  return ctx;
};

scenarios.sleep = async (check) => { // ---------- falling asleep ----------
  const o = await open();
  const { ctx, page, tile, status, loud, b } = o;
  await hurry(page, 60);
  await page.reload();
  await tile("sleep").click();
  await status("playing");
  check("the timer starts with 30 minutes", /30 more minutes/.test(await page.locator(".sleep-left").textContent()));
  await page.getByRole("radio", { name: "15" }).click();
  check("and can be changed", /1[45] more minutes/.test(await page.locator(".sleep-left").textContent()));
  check("the page is dark", (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ground").trim())) === "#101a4a");
  await page.waitForTimeout(10000); // = 10 minutes
  const quiet = await loud();
  check("the music gets quieter", quiet < 90 && quiet > 20, `${quiet}`);
  await status("ended", 30000);
  check("and stops", (await loud()) === 0 && (await page.getByText("Good night!").isVisible()));
  await b("Play").click();
  await status("playing");
  await page.waitForTimeout(500);
  check("it can start again", (await loud()) >= 95, `${await loud()}`);
  await page.getByRole("radio", { name: "∞" }).click();
  check("or play without end", await page.getByText("Music without end").isVisible());
  await page.mouse.move(5, 5);
  await page.waitForSelector("html[data-dark=true]", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => [".dock", ".now", ".tiles"].map((s) => getComputedStyle(document.querySelector(s)).opacity).join());
  check("the screen goes dark, the video stays", seen === "0,0,1", seen);
  await page.mouse.move(300, 300);
  await page.waitForSelector("html[data-dark=false]");
  check("a touch brings everything back", true);
  return ctx;
};

scenarios.clocks = async (check) => { // ---------- brushing teeth, tidying up ----------
  const { ctx, page, tile, status, b } = await open({ viewport: PHONE });
  await hurry(page, 20);
  await page.reload();
  await tile("teeth").click();
  await status("playing");
  const steps = new Set();
  const until = Date.now() + 9000;
  while (Date.now() < until && (await page.locator(".step").count())) {
    steps.add(await page.locator(".step").textContent({ timeout: 500 }).catch(() => ""));
    await page.waitForTimeout(150);
  }
  steps.delete("");
  check("three steps of brushing", steps.size === 3, [...steps].join(" | "));
  await status("ended", 15000);
  check("two minutes, then praise", await page.getByText("Sparkling clean!").isVisible());
  check("and a sticker", await page.getByText("New sticker!").isVisible());
  check("and pictures for what comes next", (await page.locator(".after .moment").count()) === 3);
  await page.locator(".after .moment").first().click();
  await status("playing");
  check("one tap goes on", (await page.getByText("Sparkling clean!").count()) === 0);
  await b("Back").click();
  await tile("tidy").click();
  await status("playing");
  await page.getByRole("radio", { name: "3", exact: true }).click();
  check("tidy-up clock with a choice of minutes", /^2:5|^3:0/.test(await page.locator(".clock b").textContent()), await page.locator(".clock b").textContent());
  await status("ended", 25000);
  check("all tidied up", await page.getByText("All tidied up!").isVisible());
  return ctx;
};

scenarios.lock = async (check) => { // ---------- child lock ----------
  const { ctx, page, tile, status, b, index } = await open({ viewport: PHONE });
  await tile("party").click();
  await status("playing");
  await b("Lock the buttons").click();
  const disabled = await page.locator(".dock button:disabled").count();
  check("the lock turns all buttons off", (await page.getByRole("slider", { name: "Position in the song" }).getAttribute("aria-disabled")) === "true" && disabled === 4 && (await page.locator(".queue").evaluate((e) => e.inert)) && !(await page.locator(".parents-button").isVisible()) && (await b("Back").isDisabled()), `${disabled}`);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  check("keys too", (await index()) === 0);
  const lock = b("Unlock the buttons, hold for two seconds");
  await lock.click();
  check("a short tap doesn't open it", await lock.isVisible());
  const at = await lock.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
  check("holding it does", (await b("Lock the buttons").isVisible()) && (await page.locator(".dock button:disabled").count()) === 0);
  await page.waitForTimeout(300);
  check("and it stays open", await b("Lock the buttons").isVisible());
  return ctx;
};

scenarios.hearts = async (check) => { // ---------- favourites ----------
  const { ctx, page, tile, status, b, title, list, saved } = await open();
  await tile("fav").click();
  check("an empty heart explains itself", await page.getByText("Nothing in here yet").isVisible());
  await tile("animals").click();
  await status("playing");
  const loved = [await title()];
  await b("Favourite song").click();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction((t) => document.querySelector("[data-now]").textContent !== t, loved[0]);
  loved.push(await title());
  await b("Favourite song").click();
  check("two hearts are kept", (await saved("hearts")).length === 2);
  await b("Back").click();
  await tile("fav").click();
  await status("playing");
  const all = new Set([await title(), ...(await list())]);
  check("favourites play only those, again and again", loved.every((t) => all.has(t)) && all.size === 2, [...all].join(" | "));
  await page.waitForTimeout(600);
  check("the list fills up by itself", (await list()).length >= 6, `${(await list()).length}`);
  await b("Favourite song").click();
  check("a heart can be taken away", (await saved("hearts")).length === 1);
  return ctx;
};

scenarios.parents = async (check) => { // ---------- parents' area ----------
  const { ctx, page, tile, status, b, pass, title, loud, saved, list } = await open({ viewport: PHONE });
  await tile("party").click();
  await status("playing");
  await b("For parents").click();
  const v = await video(page);
  check("the sum does not cover the video", v.ok, JSON.stringify(v));
  await page.keyboard.press("9");
  await page.keyboard.press("Backspace");
  await pass();
  const w = await video(page);
  check("nor does the parents' area", w.ok, JSON.stringify(w));
  await page.getByRole("slider", { name: "Highest volume" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const slider = await page.getByRole("slider", { name: "Highest volume" }).boundingBox();
  const thumb = await page.locator(".slider-thumb").boundingBox();
  check("the slider shows the volume that is set", thumb.x + thumb.width > slider.x + slider.width * 0.95, `${Math.round(thumb.x - slider.x)} of ${Math.round(slider.width)} px`);
  await page.mouse.click(slider.x + slider.width * 0.4, slider.y + slider.height / 2);
  await page.waitForTimeout(500);
  check("the volume has a limit", Math.abs((await loud()) - 40) < 4, `${await loud()}`);
  await page.route("**/api/video?id=*", (r) => r.fulfill({ json: { song: { id: "yt-abcdefghijk", title: "Grandma's Song", artist: "Grandma", lang: "en", youtube: ["abcdefghijk"] } } }));
  await page.getByLabel("YouTube link").fill("https://youtu.be/nonsense");
  await b("Add song").click();
  check("a bad link is explained", await page.getByText("can’t be played here").isVisible());
  await page.getByLabel("YouTube link").fill("https://www.youtube.com/watch?v=abcdefghijk&t=3");
  await b("Add song").click();
  await page.waitForFunction(() => document.querySelector(".upnext b").textContent === "Grandma's Song");
  check("a YouTube link plays next", true);
  const bad = await title();
  await b("Never again").click();
  await page.waitForFunction((t) => document.querySelector("[data-now]").textContent !== t, bad);
  check("a song can be ruled out", (await saved("never")).length === 1 && !(await list()).includes(bad));
  check("the added song came next", (await title()) === "Grandma's Song", await title());
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/set"));
  await b("Back").click();
  await tile("party").click();
  check("and stays away", JSON.parse((await sent).postData()).never.length === 1);
  await status("playing");
  await b("For parents").click();
  await pass();
  await page.getByRole("radio", { name: "German" }).click();
  await b("Allow again").click();
  check("until it is allowed again", (await saved("never")).length === 0 && (await saved("settings")).langs.join() === "de");
  return ctx;
};

scenarios.search = async (check) => { // ---------- looking for a song ----------
  const { ctx, page, tile, status, title, list, b } = await open({ viewport: PHONE });
  await b("Search").click();
  await page.getByLabel("Title or artist").fill("wheels on the");
  await page.getByRole("button", { name: "Play The Wheels on the Bus" }).first().click();
  await status("playing");
  check("a search result plays first", (await title()) === "The Wheels on the Bus", await title());
  check("and similar songs follow", (await list()).length >= 6);
  await b("Find a song").click();
  const v = await video(page);
  check("the search does not cover the video", v.ok, JSON.stringify(v));
  await page.getByLabel("Title or artist").fill("bruno");
  await page.getByRole("button", { name: "Play We Don't Talk About Bruno" }).first().click();
  await page.waitForFunction(() => document.querySelector(".upnext b").textContent === "We Don't Talk About Bruno");
  check("while music plays, it comes next", (await title()) === "The Wheels on the Bus");
  await b("Find a song").click();
  await page.getByLabel("Title or artist").fill("rammstein");
  await page.getByText("We don’t have this song").waitFor();
  check("a song we don't have is explained", true);
  await page.keyboard.press("Escape"); // empties the field
  await page.keyboard.press("Escape"); // closes the sheet
  await b("Back").click();
  await tile("wheels").waitFor();
  return ctx;
};

scenarios.iphone = async (check) => { // ---------- iPhone: one player, no volume ----------
  const { ctx, page, tile, status, until, b, pass } = await open({ ua: IPHONE, viewport: PHONE });
  await tile("party").click();
  await status("idle");
  await page.getByText("Tap the big button").waitFor();
  check("waits for a tap on the big button", (await page.locator(".tile").count()) === 1);
  await b("Play").click({ force: true });
  await status("playing");
  await until(1, 35000);
  check("song after song with one player", (await page.evaluate(() => window.__decks.length)) === 1);
  await b("For parents").click();
  await pass();
  check("says why there is no volume and no blending", (await page.getByText("Apple doesn’t let web pages").count()) === 2 && !(await page.locator(".fade-button").count()));
  return ctx;
};

scenarios.links = async (check) => { // ---------- song lists and links ----------
  const { ctx, page, status, title, b, pass } = await open({ path: "/de/songs", ready: false });
  check("a list for every moment", (await page.locator(".rows > li").count()) === 25);
  await page.getByRole("link", { name: /Einschlaflieder/ }).click();
  await page.waitForURL("**/de/songs/sleep");
  const rows = await page.locator(".song-list li").count();
  check("lullabies in both languages", rows > 80, `${rows}`);
  const row = page.locator(".song-list a").nth(2);
  const name = await row.locator("b").textContent();
  await row.click();
  await b("Einverstanden").click();
  await pass();
  await status("playing");
  check("a tap on a song plays it", (await title()) === name, `${await title()} / ${name}`);
  check("in the night look", (await page.locator("html").getAttribute("data-night")) === "true");
  await page.goto(`${BASE}/de/datenschutz`);
  check("the privacy page links to the terms and policies it must", (await page.locator('a[href="https://www.youtube.com/t/terms"]').count()) === 1 && (await page.locator('a[href="https://policies.google.com/privacy"]').count()) === 1);
  await b("YouTube-Einwilligung widerrufen").click();
  await page.goto(`${BASE}/de`);
  await page.locator(".moments [data-moment=party]").click();
  await page.getByText("Einmal kurz für die Eltern").waitFor();
  check("after withdrawing the consent parents are asked again", true);
  for (const p of ["/en", "/de/impressum", "/en/songs/xmas", "/sitemap.xml", "/robots.txt", "/manifest.webmanifest", "/icon.svg", "/icon-512.png"]) {
    const r = await page.request.get(BASE + p);
    check(`${p} answers`, r.ok(), `${r.status()}`);
  }
  check("an unknown page says so", (await page.request.get(`${BASE}/de/songs/nonsense`)).status() === 404);
  check("the languages are separate addresses", new URL((await page.request.get(BASE + "/", { headers: { "accept-language": "en" } })).url()).pathname === "/en");
  return ctx;
};

scenarios.screens = async (check) => { // ---------- every size ----------
  await Promise.all(
    [["small phone", 320, 568], ["phone", 390, 844], ["phone sideways", 844, 390], ["tablet", 820, 1180], ["tablet sideways", 1180, 820], ["desktop", 1600, 1000]].map(async ([name, width, height]) => {
      const { ctx, page, tile, status, b } = await open({ viewport: { width, height }, settings: { langs: ["de"] }, path: "/de" });
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const home = await wide();
      for (const m of ["party", "teeth", "sleep", "tidy", "animals"]) {
        await tile(m).click();
        await status("playing");
        await page.waitForTimeout(500);
        const v = await video(page);
        const over = await wide();
        const cut = await page.evaluate(() => [...document.querySelectorAll(".dock button, .player-top button, .stage-side > *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length);
        check(`${name}, ${m}: video free, nothing cut off`, v.ok && over <= 0 && home <= 0 && !cut, JSON.stringify({ ...v, over, home, cut }));
        await b("Zurück").click();
      }
      await tile("party").click();
      await status("playing");
      for (const [toy, box] of [["Band", ".band"], ["Malen", ".drawing"]]) {
        await page.getByRole("radio", { name: toy }).click();
        await page.waitForTimeout(300);
        // how much of the video is left when the page is scrolled so far that no button lies on the toy
        const seen = await page.evaluate((box) => {
          const r = document.querySelector(box).getBoundingClientRect();
          const d = document.querySelector(".dock-play").getBoundingClientRect();
          const v = document.querySelector(".tiles").getBoundingClientRect();
          const scroll = Math.max(0, r.bottom - (r.left < d.right && r.right > d.left ? d.top : innerHeight));
          return (Math.min(v.bottom - scroll, innerHeight) - Math.max(0, v.top - scroll)) / v.height;
        }, box);
        check(`${name}, ${toy}: the video stays in sight`, seen >= 0.6 && (await wide()) <= 0, `${Math.round(seen * 100)} %, ${await wide()}`);
      }
      await ctx.close();
    }),
  );
};

// ---------- run ----------

const wanted = process.argv.slice(2);
const names = Object.keys(scenarios).filter((n) => !wanted.length || wanted.includes(n));
let bad = 0, good = 0;
const run = async (name) => {
  const lines = [];
  const check = (what, ok, more = "") => {
    if (ok) good++;
    else bad++;
    lines.push(`  ${ok ? "ok  " : "FAIL"} ${what}${more && !ok ? ` (${more})` : ""}`);
  };
  const t = Date.now();
  let ctx;
  try {
    ctx = await scenarios[name](check);
    const errors = ctx?.pages().flatMap((p) => p.errors ?? []) ?? [];
    check("no errors in the page", !errors.length, errors.join("; "));
  } catch (e) {
    check("finished", false, String(e.message).split("\n").slice(0, 3).join(" "));
  }
  await ctx?.close().catch(() => {});
  console.log(`${name} (${((Date.now() - t) / 1000).toFixed(0)} s)\n${lines.join("\n")}`);
};
const todo = [...names];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (todo.length) await run(todo.shift());
}));
await browser.close();
console.log(`\n${good} of ${good + bad} checks passed`);
process.exit(bad ? 1 : 0);
