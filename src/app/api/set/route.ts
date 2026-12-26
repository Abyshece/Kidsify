import { buildSet, parseWish } from "@/lib/set-builder";

const ids = (x: unknown, max: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string").slice(-max) : []);

// POST /api/set
//   { wish: { moment, langs, age }, first?, exclude?, never?, seed?, offset? } -> { cues, seed, offset, own }
// "first": the id of a song to start with.
// "exclude": songs played lately, oldest first; they only come back when nothing else is left.
// "never": songs the parents ruled out. Nothing about the request is stored.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "invalid_json" }, { status: 400 });
  const wish = parseWish(body.wish);
  if (!wish) return Response.json({ error: "invalid_wish" }, { status: 400 });
  const seed = Number.isInteger(body.seed) ? (body.seed as number) : undefined;
  const offset = Number.isInteger(body.offset) && (body.offset as number) >= 0 ? (body.offset as number) : 0;
  return Response.json(buildSet(wish, { exclude: ids(body.exclude, 300), never: ids(body.never, 500), seed, offset, first: typeof body.first === "string" ? body.first : undefined }));
}
