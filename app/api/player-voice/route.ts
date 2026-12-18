import { designPlayerVoice } from "@infiplot/engine";
import type { PlayerVoiceProfile, Session } from "@infiplot/types";
import { NextResponse } from "next/server";
import { loadRequestEngineConfig } from "@/lib/config";
import { requireUser } from "@/lib/supabase/guard";

export const runtime = "nodejs";

type Body = {
  session?: Session;
  clientTts?: boolean;
};

/**
 * Backfill the player's own voice for sessions saved before playerVoice
 * existed. Stateless: the client sends its carried Session; nothing is stored
 * on the server. Returns `{ playerVoice: null }` when TTS is off or design
 * failed, so the caller simply keeps playing without a player voice.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const session = body.session;
  if (!session || typeof session.worldSetting !== "string" || !Array.isArray(session.characters)) {
    return NextResponse.json({ error: "session is required" }, { status: 400 });
  }

  try {
    const clientOwnsTts = body.clientTts === true;
    const config = loadRequestEngineConfig(clientOwnsTts);
    if (!config.tts && !clientOwnsTts) {
      return NextResponse.json({ playerVoice: null });
    }
    const existing = session.playerVoice;
    if (existing?.voiceDescription) {
      return NextResponse.json({ playerVoice: existing });
    }
    const playerVoice: PlayerVoiceProfile | undefined = await designPlayerVoice(
      config,
      session,
      session.storyState,
      { allowTextOnly: clientOwnsTts },
    );
    return NextResponse.json({ playerVoice: playerVoice ?? null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[api/player-voice] failed: ${message}`);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
