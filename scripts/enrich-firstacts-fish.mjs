#!/usr/bin/env node
/**
 * Enrich every prebaked homepage card with a Fish Audio voice slot
 * (`characters[i].fishSlot`), so that when the server runs Fish TTS, players
 * entering via a homepage card still get a voice matched to the character's
 * age, gender and lead/extra role — without any network call or LLM cost.
 *
 * The 21-slot roster (19 distinct reference ids from the ReferanceVoice
 * folder + the fixed narrator) lives in lib/tts-client/fish.ts. The slot for
 * each Chinese card is picked by `pickFishSlot(voiceDescription, name,
 * { lead: i === 0 })`: the first listed character is treated as the lead
 * (主角), everyone else as supporting (配角).
 *
 * The English / Japanese sets are translations of the Chinese cards with the
 * same card order and the same character indexes, so they simply inherit the
 * `fishSlot` their Chinese counterpart received (their translated
 * voiceDescription is never re-parsed — that keeps one character on one
 * voice across all three languages).
 *
 * A handful of legacy portrait cards carry an unfilled prompt template as
 * voiceDescription ("请根据角色名「…」推断其性别…"), which says nothing about
 * the character. Those few are pinned by hand in SLOT_OVERRIDES below, using
 * the story's own narration / lineDelivery as the evidence.
 *
 * Idempotent: re-running rewrites the same slots. Only `fishSlot` is added;
 * voice / scene / storyState / everything else is untouched.
 *
 * Usage:
 *   node scripts/enrich-firstacts-fish.mjs            # write
 *   node scripts/enrich-firstacts-fish.mjs --dry-run  # report only
 */

import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { pickFishSlot, isValidFishSlot, FISH_SLOTS } from "../lib/tts-client/fish.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(__dirname, "..");
const HOME_DIR = join(WEB_ROOT, "public", "home");
const DRY_RUN = process.argv.includes("--dry-run");

/** dir → Chinese source dir whose slots it inherits (null = pick here). */
const SETS = [
  { dir: "firstact", inherit: null },
  { dir: "firstact-portrait", inherit: null },
  { dir: "firstact-en", inherit: "firstact" },
  { dir: "firstact-ja", inherit: "firstact" },
  { dir: "firstact-portrait-en", inherit: "firstact-portrait" },
  { dir: "firstact-portrait-ja", inherit: "firstact-portrait" },
];

/**
 * Hand-picked slots for cards whose voiceDescription is an unfilled prompt
 * template rather than a real description. Keys are "<dir>/<file>#<index>".
 */
const SLOT_OVERRIDES = {
  // 《线条诗人》: 混沌之音 — a formless entity; its only line is delivered
  // "从四面八方传来，低沉沙哑，带着回响". Deep, ancient, supporting → 男老年配角.
  "firstact-portrait/f14.json#1": "m_old_extra",
  // 《狼外婆的糖果屋》: 精灵（银叶）— "巴掌大的精灵…她抬头看你"; line is
  // "气若游丝，声音颤抖". Tiny, fragile, female, supporting → 女童年配角.
  "firstact-portrait/f26.json#1": "f_child_extra",
  // 《波普英雄》: 洛琳 — "一个被怪物追赶的女人", the protagonist's colleague at
  // the comic shop; young adult woman, supporting → 女青年配角.
  "firstact-portrait/m17.json#1": "f_young_extra",
};

const stats = new Map();
const slotsByKey = new Map(); // "<dir>/<file>#<i>" → slot (works for --dry-run too)
let cardsTouched = 0;
let charsTouched = 0;

for (const set of SETS) {
  const dir = join(HOME_DIR, set.dir);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  let setChars = 0;

  for (const file of files) {
    const path = join(dir, file);
    const raw = readFileSync(path, "utf8");
    const card = JSON.parse(raw);
    const characters = card.characters ?? [];

    let source = characters;
    if (set.inherit) {
      const srcPath = join(HOME_DIR, set.inherit, file);
      const src = JSON.parse(readFileSync(srcPath, "utf8"));
      source = src.characters ?? [];
      if (source.length !== characters.length) {
        throw new Error(
          `${set.dir}/${file}: ${characters.length} characters but ${set.inherit}/${file} has ${source.length} — card order drifted, refusing to inherit`,
        );
      }
    }

    characters.forEach((c, i) => {
      const key = `${set.dir}/${file}#${i}`;
      let slot;
      if (set.inherit) {
        slot =
          slotsByKey.get(`${set.inherit}/${file}#${i}`) ?? source[i].fishSlot;
        if (!isValidFishSlot(slot)) {
          throw new Error(
            `${key}: source ${set.inherit}/${file}#${i} has no valid fishSlot yet — run the script on the Chinese sets first`,
          );
        }
      } else {
        slot =
          SLOT_OVERRIDES[key] ??
          pickFishSlot(c.voiceDescription ?? "", c.name ?? "", { lead: i === 0 });
        if (!isValidFishSlot(slot)) {
          throw new Error(`${key}: pickFishSlot produced invalid slot "${slot}"`);
        }
      }
      c.fishSlot = slot;
      slotsByKey.set(key, slot);
      setChars++;
      stats.set(slot, (stats.get(slot) ?? 0) + 1);
    });

    const out = JSON.stringify(card);
    if (out !== raw) {
      if (!DRY_RUN) writeFileSync(path, out, "utf8");
      cardsTouched++;
    }
    charsTouched += characters.length;
  }
  console.log(`${set.dir.padEnd(24)} ${String(files.length).padStart(2)} cards  ${String(setChars).padStart(3)} characters${set.inherit ? `  (slots inherited from ${set.inherit})` : ""}`);
}

console.log(`\n${DRY_RUN ? "[dry-run] " : ""}${cardsTouched} cards changed, ${charsTouched} character slots written.`);
console.log("\nSlot distribution across all sets:");
for (const s of FISH_SLOTS) {
  const n = stats.get(s.id) ?? 0;
  if (n > 0) console.log(`  ${s.id.padEnd(14)} ${String(n).padStart(3)}   ${s.defaultReferenceId}`);
}
