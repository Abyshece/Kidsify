#!/usr/bin/env node
// data/songs.tsv and data/cuts.tsv -> src/data/songs.json, with checks. Run: npm run catalog
import fs from "node:fs";

const MOMENTS = fs.readFileSync("src/lib/moments.ts", "utf8").match(/type SongMoment =([^;]+);/)[1].match(/"[^"]+"/g).map((s) => s.slice(1, -1));
const [head, ...lines] = fs.readFileSync("data/songs.tsv", "utf8").trimEnd().split("\n");
const cols = head.split("\t");
const slug = (s) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Where the music starts and ends in a video, in seconds (0 = the end isn't known). */
const CUTS = new Map(
  fs.readFileSync("data/cuts.tsv", "utf8").trimEnd().split("\n").filter((l) => !l.startsWith("#")).slice(1).map((l) => {
    const [video, from, to] = l.split("\t");
    return [video, [+from, +to]];
  }),
);

/** The picture of a song, for children who can't read: the first word that fits the title. Otherwise it has the picture of its moment. */
const PICTURES = [
  ["shark", /shark|\bhai\b|haie|baby-hai/], ["bee", /\bbees?\b|biene|bumblebee|beehive|hummel|\bbuzz/], ["duck", /duck|\bente|entchen|entlein/], ["bus", /\bbus/],
  ["fire-engine", /feuerwehr|fire ?truck|fire ?engine|firefighter|fire drill/], ["police", /polizei|police/], ["ambulance", /ambulance|krankenwagen|tatü/], ["tractor", /tra[ck]tor|\btrecker/], ["crane", /bagger|excavator|baustelle|construction|digger|bob der bau|bob the bui|kran\b/],
  ["train", /\btrain|eisenbahn|\bzug\b|tschu|\bchoo|lokomotive|lukas der/], ["plane", /flugzeug|airplane|\bplanes?\b|\bflieger|paper plane/], ["rocket", /rocket|rakete|\bspace|weltraum|planet|mondfahrt|major tom|astronaut/], ["boat", /\bboat|\bboot\b|\bschiff|\bship|pirat|sailor|submarine|seemann|\bmatros|\bmeer\b/], ["bike", /fahrrad|bicycle|\bbike|\brad fahr/], ["truck", /truck|laster\b|müllabfuhr|müllauto/], ["car", /\bcars?\b|\bauto|driving|brumm/],
  ["croc", /[kc]ro[kc]odil|alligator|schnappi/], ["elephant", /elefant|elephant/], ["monkey", /monkey|\baffe|pavian|schimpans|chimp/], ["gorilla", /gorilla/], ["lion", /\blion|löwe|hakuna|ewige kreis|circle of life|wimoweh/], ["tiger", /tiger/], ["giraffe", /giraffe/], ["hippo", /hippo|nilpferd/],
  ["kangaroo", /k[aä]n[gn]g?[au]r[uo]|kängu/], ["penguin", /pinguin|penguin/], ["panda", /panda/], ["koala", /koala/], ["dino", /dino|t-rex|tyranno/], ["dragon", /drache|dragon|tabaluga/], ["unicorn", /einhorn|unicorn/], ["horse", /pferd|horse|pony|hopp,? hopp|hoppe,? hoppe|\breiter/], ["donkey", /\besel|donkey/],
  ["cow", /macdonald|\bkuh\b|\bcows?\b|\bbauer|\bfarm/], ["pig", /schwein|\bpigg?|peppa/], ["sheep", /schaf\b|schäf|sheep|lamb|\blamm/], ["goose", /\bgans\b|gänse|goose|geese/], ["chicken", /henne|huhn|hühner|\bhahn|chicken|rooster|\bhen\b|küken|\bchicks?\b|pulcino/],
  ["cat", /katze|\bcats?\b|kitten|\bkater|\bmiau|pussy/], ["dog", /\bhund|\bdogg?(y|ies|s)?\b|bingo|puppy|paw patrol|wuff/], ["mouse", /\bmaus|mäuse|\bmouse|\bmice|hickory/], ["rabbit", /\bhase|\bhäs|osterhas|kaninchen|bunny|bunnies|rabbit/], ["bear", /\bbär|tanzbär|\bbears?\b|gummibär|gummy bear|balu/],
  ["teddy", /teddy/], ["fox", /\bfuchs|\bfox/], ["wolf", /\bwolf|wölf/], ["squirrel", /eichhörn|squirrel/], ["hedgehog", /\bigel|hedgehog/], ["owl", /\beule|\bowl/], ["frog", /frosch|frösch|\bfrog|\bunken?\b/], ["snake", /schlange|\bsnake/], ["turtle", /turtle|schildkröt/], ["snail", /schnecke|\bsnail/],
  ["spider", /spinne|spider/], ["butterfly", /schmetterling|butterfl|raupe|caterpillar/], ["ladybug", /käfer|ladybug|ladybird/], ["worm", /\bwurm|\bworm/], ["octopus", /oktopus|octopus|tintenfisch|krake/], ["dolphin", /delfin|delphin|dolphin/], ["whale", /\bwale?\b|\bwhale/], ["fish", /\bfisch|\bfish|unter dem meer|under the sea|nemo/], ["crab", /krabbe|\bcrab|krebs/],
  ["bird", /vogel|vögel|\bbirds?|kuckuck|kakadu|papagei|parrot|amsel|spatz|storch|rabe\b|robin/], ["robot", /robot/],
  ["toothbrush", /zähne|zahn|tooth|teeth|brush/], ["soap", /hände ?-?wasch|wash|waschen|\bsoap|seife|scrub/], ["bath", /\bbath|badewann|badelied|\bbade/], ["toilet", /potty|töpfchen|\bkaka|toilet|\bklo|\bpoo?p?\b|\bpipi|diaper|windel/], ["broom", /clean ?-?up|aufräum|tidy|\bputz/],
  ["banana", /banan/], ["apple", /apple|\bapfel|äpfel/], ["strawberry", /erdbeer|strawberr|\bberr|beeren|fruit|obst/], ["icecream", /ice cream|\beis\b|eiscreme/], ["pizza", /pizza/], ["spaghetti", /spaghetti|nudel|pasta|noodle/], ["chocolate", /schoko|chocolate/], ["cookie", /cookie|keks|plätzchen|muffin/], ["cake", /kuchen|\bcake|birthday|geburtstag|bäckerei|\bbirth/],
  ["potato", /potato|kartoffel/], ["fries", /pommes|\bfries/], ["carrot", /karotte|möhre|carrot/], ["broccoli", /gemüse|vegetable|brokkoli|broccoli/], ["cheese", /cheese|\bkäse/], ["mango", /mango/], ["coconut", /coconut|kokos/], ["popcorn", /popcorn/], ["donut", /donut|\bbuns/], ["egg", /\beier|\begg|humpty|ostere/], ["lollipop", /lolli|candy|bonbon|süßes|trick or/],
  ["santa", /weihnachtsmann|santa|nikolaus|ho ho/], ["tree", /tannenbaum|christmas|weihnacht|navidad|jingle|advent/], ["snowman", /schneemann|snowman|\bfrosty/], ["snowflake", /schnee|\bsnow|let it go|lass jetzt los|zeige dich|winter/], ["bell", /\bbells?\b|glöckchen|glocke|\bklingeling/],
  ["pumpkin", /halloween|pumpkin|kürbis/], ["ghost", /\bghost|geist|gespenst|monster|spooky|hexe|witch|creepy|zombie|vampir/], ["lantern", /laterne|lantern|sankt martin|st\.? martin/], ["chick", /\boster|easter/],
  ["letters", /abc|alphabet|buchstabe|phonics|letter/], ["numbers", /\bcount|zahlen|zählen|numbers?\b|eins,? zwei|1-?2-?3|\bone,? two|once i caught/], ["rainbow", /regenbogen|rainbow|\bcolou?rs?\b|farbe/], ["watch", /uhr\b|uhren|\bclock|\btime\b|days of the week|\bmonths|wochentag|jahresuhr/], ["eyes", /peek ?-?a|guck ?guck|\beyes?\b|\baugen/], ["school", /schule|\bschool|kindergarten|kita\b/], ["globe", /\bworld|\bwelt/],
  ["foot", /\btoes|\bfeet|\bfuß|füße|walking|stomp|spazier|marching/], ["shoe", /\bshoe|\bschuh/], ["clap", /clap|klatsch|happy and you know|patsche|pat-a/], ["hand", /\bfinger|\bhands?\b|\bhände?\b|\bhigh five/], ["muscle", /körperteil|\bhead,? should|kopf,? schulter|gymnastik|\bstark|\bstrong|workout/],
  ["rain", /\bregen\b|es regnet|\brain\b|raining/], ["sunflower", /sonnenblum|sunflower/], ["tulip", /frühling|spring\b|\bmai\b|\bblume|blümelein|\bflower|\brose|garten\b|garden/], ["sun", /\bsonne|\bsun\b|sunshine|sunny|sommer|summer|good morning|guten morgen|bruder jakob|sunrise/], ["tree2", /\bwald|\bbaum\b|\btree\b|\bbäume|jungle|dschungel|probier.s mal|bare necess/], ["palm", /beach|strand|hawaii|tropic/], ["fire", /\bfire\b|\blava|\bfeuer\b/],
  ["moon", /\bmond|\bmoon|gute? nacht|guten abend|good ?night|\bschlaf|\bsleep|lullab|lalelu|sandmann|bedtime|dream|träum|hush|rock-?a-?bye/], ["star", /stern|\bstars?\b|twinkle|funkel/], ["bed", /\bbeds?\b|\bbett(chen)?\b/],
  ["crown", /prinzess|princess|\bking\b|\bkönig|queen/], ["castle", /schloss|castle|zauber|magic/], ["circus", /zirkus|circus|manege/], ["carousel", /karussell|ringel|ring a ring|merry-go/], ["ball", /fußball|football|\bball\b|soccer|waka waka/], ["balloon", /ballon|balloon/], ["kite", /\bkite/], ["palette", /\bmalen|\bpaint/], ["book", /\bbook|\bbuch/], ["cap", /cowboy|\bcap\b|mein hut/],
  ["guitar", /guitar|gitarre|\brock(ing?)?\b/], ["drum", /drum|trommel/], ["trumpet", /trumpet|trompete|musikant/], ["piano", /piano|klavier/], ["party", /\bparty/], ["family", /family|familie|\bgranny|\boma\b|\bopa\b/], ["baby", /\bbaby|\bbabies/], ["heart", /\blove|\blieb\b|\bliebe\b|\bherz|\bheart|lieblings/], ["hug", /friend|freund|\bhug|kuschel|umarm/], ["smile", /\bhello|\bhallo|\bhappy|\blach|fröhlich|\bsmile/], ["zany", /quatsch|\bsilly|verrückt|\bcrazy/],
];
const pictureOf = (title) => PICTURES.find(([, words]) => words.test(title.toLowerCase()))?.[0];

/** Views as 0 to 100. German videos reach far fewer people, so each language has its own scale (from, to, in powers of ten). */
const SCALE = { de: [4, 8.4], en: [5.5, 10] };
const popOf = (lang, views) => Math.max(1, Math.min(100, Math.round((100 * (Math.log10(views) - SCALE[lang][0])) / (SCALE[lang][1] - SCALE[lang][0]))));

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
  const cuts = Object.fromEntries(youtube.filter((v) => CUTS.has(v)).map((v) => [v, CUTS.get(v)]));
  for (const [v, [a, b]] of Object.entries(cuts)) if (!(a >= 0 && a < 120 && (b === 0 || b > a + 20))) no(`the cut of ${v} can't be right`);
  return { id, title: r.title, artist: r.artist, lang: r.lang, moments, age: [from, to], energy: +r.energy, pop: +r.views ? popOf(r.lang, +r.views) : Math.round(+r.pop / 2), ...(+r.views ? { views: +r.views } : {}), ...(pictureOf(r.title) ? { art: pictureOf(r.title) } : {}), work: r.work || id, youtube, ...(Object.keys(cuts).length ? { cuts } : {}), ...(r.sec ? { sec: +r.sec } : {}) };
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
