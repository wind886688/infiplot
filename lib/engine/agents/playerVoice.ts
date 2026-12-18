import { chat } from "@infiplot/ai-client";
import {
  isFish,
  isStepfun,
  isValidFishSlot,
  isValidStepfunVoiceId,
  provisionVoice,
} from "@infiplot/tts-client";
import type {
  EngineConfig,
  PlayerVoiceProfile,
  Session,
  StoryState,
} from "@infiplot/types";
import { parseJsonLoose } from "../jsonParser";
import {
  buildPlayerVoiceSystem,
  buildPlayerVoiceUserMessage,
} from "../prompts";

// ──────────────────────────────────────────────────────────────────────
//  Player voice director — the POV character "你" is never part of
//  Session.characters (Writer/Painter/CharacterDesigner all treat it as
//  the audience proxy), so their spoken lines get their own profile here.
//
//  One text call: infer gender/age/persona from StoryState.protagonist
//  (never from the UI nickname) and pick a Fish lead slot or StepFun
//  preset. Voice provisioning itself is a local slot lookup on Fish /
//  StepFun; only the Xiaomi voicedesign path makes a network call.
//  Everything degrades to `undefined` — the game stays playable silent.
// ──────────────────────────────────────────────────────────────────────

type PlayerVoiceOutput = {
  voiceDescription?: string;
  fishSlot?: string;
  stepfunVoiceId?: string;
};

/** The player is the protagonist, so Fish always uses a `_lead` slot.
 *  Accept an `_extra` pick from the model but promote it to its lead twin;
 *  reject narrator / unknown ids so the keyword fallback can take over. */
function normalizePlayerFishSlot(id: string | undefined): string | undefined {
  if (!isValidFishSlot(id)) return undefined;
  // Roster ids use the short "mid" bucket (m_mid_lead / f_mid_lead).
  const m = /^([mf])_(child|teen|young|mid|old)_(lead|extra)$/.exec(id!.trim());
  if (!m) return undefined;
  return `${m[1]}_${m[2]}_lead`;
}

export async function designPlayerVoice(
  config: EngineConfig,
  session: Session,
  storyState?: StoryState,
  opts?: { allowTextOnly?: boolean },
): Promise<PlayerVoiceProfile | undefined> {
  // Without any TTS config there is nothing to synthesize. The one exception
  // is a browser-BYO TTS user whose server-side TTS was intentionally dropped
  // (clientTts:true): they only need the voiceDescription card to provision
  // their own Xiaomi voice locally.
  if (!config.tts && !opts?.allowTextOnly) return undefined;
  const fish = !!config.tts && isFish(config.tts);
  const stepfun = !!config.tts && isStepfun(config.tts);
  const state = storyState ?? session.storyState;

  let out: PlayerVoiceOutput = {};
  try {
    const raw = await chat(
      config.text,
      [
        {
          role: "system",
          content: buildPlayerVoiceSystem({ stepfun, fish }),
        },
        {
          role: "user",
          content: buildPlayerVoiceUserMessage(session, state),
        },
      ],
      { temperature: 0.5, tag: "player-voice" },
    );
    try {
      out = parseJsonLoose<PlayerVoiceOutput>(raw);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[playerVoice] JSON parse failed: ${msg}`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[playerVoice] design LLM failed: ${msg}`);
  }

  let voiceDescription = (out.voiceDescription ?? "").trim();
  if (!voiceDescription) {
    // Fallback card built from the role itself; pickFishSlot can still read
    // gender/age words out of the protagonist description.
    const role = (state?.protagonist ?? "").trim() || session.worldSetting.slice(0, 120);
    voiceDescription = `玩家扮演的主角：${role}`;
  }
  const fishSlot = fish ? normalizePlayerFishSlot(out.fishSlot) : undefined;
  const stepfunVoiceId =
    stepfun && isValidStepfunVoiceId(out.stepfunVoiceId)
      ? out.stepfunVoiceId!.trim()
      : undefined;

  let voice: PlayerVoiceProfile["voice"];
  if (config.tts) {
    try {
      voice = await provisionVoice(config.tts, voiceDescription, "player", {
        fishSlot,
        stepfunVoiceId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[playerVoice] provision failed: ${msg}`);
    }
  }

  const profile: PlayerVoiceProfile = {
    voiceDescription,
    ...(fishSlot ? { fishSlot } : {}),
    ...(stepfunVoiceId ? { stepfunVoiceId } : {}),
    ...(voice ? { voice } : {}),
  };
  console.log(
    `[playerVoice] designed provider=${config.tts ? voice?.provider ?? "unknown" : "off"}` +
      ` fishSlot=${profile.fishSlot ?? "-"} llmFish=${JSON.stringify(out.fishSlot ?? "")}` +
      ` stepfunVoiceId=${profile.stepfunVoiceId ?? "-"}` +
      ` desc=${JSON.stringify(voiceDescription.slice(0, 80))}`,
  );
  return profile;
}
