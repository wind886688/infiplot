import type { Session } from "@infiplot/types";

/** A dialogue explicitly written as `已知角色名：台词`. */
export type NamedDialogue = { speaker: string; line: string };

const QUOTE_PAIRS: Array<[string, string]> = [
  ["「", "」"],
  ["『", "』"],
  ["“", "”"],
  ["‘", "’"],
  ["\"", "\""],
  ["'", "'"],
];

/**
 * Parse a paragraph that starts with an exact, known character name followed
 * by a colon. Unknown labels and prose such as `陈然然看着钟表：...` remain
 * narration; this intentionally does not guess speaker names.
 */
export function parseKnownSpeakerDialogue(
  value: string,
  knownSpeakers: readonly string[],
): NamedDialogue | null {
  const text = value.trim();
  const match = /^([^：:\r\n]{1,20})\s*[：:]\s*([\s\S]+)$/.exec(text);
  if (!match) return null;

  const label = match[1]!.trim();
  const speaker = knownSpeakers.find((name) => name === label);
  if (!speaker) return null;

  let line = match[2]!.trim();
  let quoted = false;
  for (const [open, close] of QUOTE_PAIRS) {
    if (
      line.startsWith(open) &&
      line.endsWith(close) &&
      line.length >= open.length + close.length
    ) {
      line = line.slice(open.length, line.length - close.length).trim();
      quoted = true;
      break;
    }
  }
  // Without quotes a second line may be narration or another speaker. Do not
  // assign the whole mixed block to the first character by guessing.
  if (!line || (!quoted && /[\r\n]/.test(line))) return null;
  return { speaker, line };
}

export type LegacyDialogueMigration = {
  session: Session;
  changedAudioKeys: string[];
};

/** Repair old saved beats that stored a known NPC line as pure narration. */
export function migrateLegacySessionDialogues(
  session: Session,
): LegacyDialogueMigration {
  const knownSpeakers = session.characters
    .map((character) => character.name)
    .filter((name) => name && name !== "你" && name !== session.playerName);
  const changedAudioKeys: string[] = [];
  let changed = false;

  const history = session.history.map((entry) => {
    let sceneChanged = false;
    const beats = entry.scene.beats.map((beat) => {
      if (beat.speaker || beat.line || !beat.narration) return beat;
      const parsed = parseKnownSpeakerDialogue(beat.narration, knownSpeakers);
      if (!parsed) return beat;

      changed = true;
      sceneChanged = true;
      changedAudioKeys.push(`${entry.scene.id}:${beat.id}`);
      return {
        ...beat,
        narration: undefined,
        speaker: parsed.speaker,
        line: parsed.line,
      };
    });
    return sceneChanged
      ? { ...entry, scene: { ...entry.scene, beats } }
      : entry;
  });

  return {
    session: changed ? { ...session, history } : session,
    changedAudioKeys,
  };
}
