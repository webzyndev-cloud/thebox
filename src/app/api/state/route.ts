import { ensureSnapshot } from "@/lib/game/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await ensureSnapshot();
    return Response.json(snapshot, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    return Response.json({ error: message }, { status: 500 });
  }
}
