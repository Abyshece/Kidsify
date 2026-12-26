import type { NextRequest } from "next/server";
import { searchSongs } from "@/lib/set-builder";

// GET /api/search?q=moon -> { songs }
export async function GET(request: NextRequest) {
  return Response.json({ songs: searchSongs((request.nextUrl.searchParams.get("q") ?? "").slice(0, 100)) });
}
