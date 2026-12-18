import type { CharacterVoice, TtsConfig } from "@infiplot/types";

// Fish Audio TTS. Unlike Xiaomi (which "designs" a voice per character from a
// text description) and StepFun (which picks one of 32 presets), Fish speaks
// with a CLONED voice identified by an opaque `reference_id`. Those ids are
// minted on fish.audio by the account owner, so the catalog below is a fixed
// roster of 21 slots — 旁白 + 男/女 × 老年/中年/青年/少年/童年 × 主角/配角 —
// taken from the account's voice library (F:\AI\AIAudio\ReferanceVoice, the
// same set the Drama3 配音测试 project uses; the id is the reference_id in
// each file name).
//
// Two library gaps are covered by borrowing the closest owned voice:
//   - 男·童年 only has 配角 → m_child_lead also points at 男童年配角.
//   - 女·少年 only has 主角 → f_teen_extra also points at 女少年主角.
//
// Selection mirrors the reference reading app (D:\xiaozhu-phone\test-reading):
// the CharacterDesigner LLM picks a slot id from the rendered catalog, and the
// keyword scorer here is only the fallback for LLM hallucination / orphan
// speakers. Provision is a pure function — no network call.

export type FishAge = "old" | "middle" | "young" | "teen" | "child";

export type FishSlotId =
  | "narrator"
  | "m_old_lead"
  | "m_old_extra"
  | "m_mid_lead"
  | "m_mid_extra"
  | "m_young_lead"
  | "m_young_extra"
  | "m_teen_lead"
  | "m_teen_extra"
  | "m_child_lead"
  | "m_child_extra"
  | "f_old_lead"
  | "f_old_extra"
  | "f_mid_lead"
  | "f_mid_extra"
  | "f_young_lead"
  | "f_young_extra"
  | "f_teen_lead"
  | "f_teen_extra"
  | "f_child_lead"
  | "f_child_extra";

export type FishSlot = {
  id: FishSlotId;
  /** 中文标签，同时用于提示词清单与调试日志。 */
  label: string;
  gender: "male" | "female" | "narrator";
  age: FishAge;
  lead: boolean;
  /** 账号自带的默认音色 id；env 的 TTS_VOICE_MAP 可按槽位覆盖。 */
  defaultReferenceId: string;
};

export const FISH_SLOTS: FishSlot[] = [
  {
    id: "narrator",
    label: "旁白（叙述者）",
    gender: "narrator",
    age: "young",
    lead: false,
    defaultReferenceId: "fbe02f8306fc4d3d915e9871722a39d5",
  },
  // ── 男 ──────────────────────────────────────────────────────────────
  {
    id: "m_old_lead",
    label: "男·老年（主角）",
    gender: "male",
    age: "old",
    lead: true,
    defaultReferenceId: "3fdf8529d2cc4f85ad8dd51ce17eb129",
  },
  {
    id: "m_old_extra",
    label: "男·老年（配角）",
    gender: "male",
    age: "old",
    lead: false,
    defaultReferenceId: "617543ad03cc4a719ee0acd44e524974",
  },
  {
    id: "m_mid_lead",
    label: "男·中年（主角）",
    gender: "male",
    age: "middle",
    lead: true,
    defaultReferenceId: "59cb5986671546eaa6ca8ae6f29f6d22",
  },
  {
    id: "m_mid_extra",
    label: "男·中年（配角）",
    gender: "male",
    age: "middle",
    lead: false,
    defaultReferenceId: "4f9c8f52d0ab48d597b44d9717ba6cd6",
  },
  {
    id: "m_young_lead",
    label: "男·青年（主角）",
    gender: "male",
    age: "young",
    lead: true,
    defaultReferenceId: "530a14adc5bf4189a86ca6af52e234b5",
  },
  {
    id: "m_young_extra",
    label: "男·青年（配角）",
    gender: "male",
    age: "young",
    lead: false,
    defaultReferenceId: "63ae0a9e452f48cca1af874f93853d81",
  },
  {
    id: "m_teen_lead",
    label: "男·少年（主角）",
    gender: "male",
    age: "teen",
    lead: true,
    defaultReferenceId: "cc8f66da7ed04a4e93f45e808991a204",
  },
  {
    id: "m_teen_extra",
    label: "男·少年（配角）",
    gender: "male",
    age: "teen",
    lead: false,
    defaultReferenceId: "0c2afaa94c0c4f02a6e0ce02db1bf5ba",
  },
  {
    // 库里没有“男童年主角”，借同性别同年龄的 男童年配角。
    id: "m_child_lead",
    label: "男·童年（主角）",
    gender: "male",
    age: "child",
    lead: true,
    defaultReferenceId: "214535ee6a124634a009df311202aece",
  },
  {
    id: "m_child_extra",
    label: "男·童年（配角）",
    gender: "male",
    age: "child",
    lead: false,
    defaultReferenceId: "214535ee6a124634a009df311202aece",
  },
  // ── 女 ──────────────────────────────────────────────────────────────
  {
    id: "f_old_lead",
    label: "女·老年（主角）",
    gender: "female",
    age: "old",
    lead: true,
    defaultReferenceId: "0fe54a5c9abf4d72b8ff2a635c34ec6b",
  },
  {
    id: "f_old_extra",
    label: "女·老年（配角）",
    gender: "female",
    age: "old",
    lead: false,
    defaultReferenceId: "b8f1240ca8f64c08b45abb1d148cd45a",
  },
  {
    id: "f_mid_lead",
    label: "女·中年（主角）",
    gender: "female",
    age: "middle",
    lead: true,
    defaultReferenceId: "d427d057b48b4e759526e971acea0977",
  },
  {
    id: "f_mid_extra",
    label: "女·中年（配角）",
    gender: "female",
    age: "middle",
    lead: false,
    defaultReferenceId: "42679f2120c44b92ae162bec78ec6930",
  },
  {
    id: "f_young_lead",
    label: "女·青年（主角）",
    gender: "female",
    age: "young",
    lead: true,
    defaultReferenceId: "fbc72b95a06d4ad18d7e8986e7f04430",
  },
  {
    id: "f_young_extra",
    label: "女·青年（配角）",
    gender: "female",
    age: "young",
    lead: false,
    defaultReferenceId: "faccba1a8ac54016bcfc02761285e67f",
  },
  {
    id: "f_teen_lead",
    label: "女·少年（主角）",
    gender: "female",
    age: "teen",
    lead: true,
    defaultReferenceId: "7a5e2b09b46e4d3680eddbe04380339f",
  },
  {
    // 库里没有“女少年配角”，借同性别同年龄的 女少年主角。
    id: "f_teen_extra",
    label: "女·少年（配角）",
    gender: "female",
    age: "teen",
    lead: false,
    defaultReferenceId: "7a5e2b09b46e4d3680eddbe04380339f",
  },
  {
    id: "f_child_lead",
    label: "女·童年（主角）",
    gender: "female",
    age: "child",
    lead: true,
    defaultReferenceId: "28e0de28f2414379929ce00b59fbc40b",
  },
  {
    id: "f_child_extra",
    label: "女·童年（配角）",
    gender: "female",
    age: "child",
    lead: false,
    defaultReferenceId: "67037733237b48fe882734f41fbd1e82",
  },
];

export const FISH_SLOT_IDS: FishSlotId[] = FISH_SLOTS.map((s) => s.id);

const FISH_SLOT_SET = new Set<string>(FISH_SLOT_IDS);
const FISH_SLOT_BY_ID = new Map<string, FishSlot>(FISH_SLOTS.map((s) => [s.id, s]));

/** True iff `id` is one of the 21 roster slots. Drops LLM-hallucinated ids
 *  before they reach the synth path (a bad slot would otherwise fall back to
 *  the narrator voice and read every NPC in 旁白's voice). */
export function isValidFishSlot(id: string | null | undefined): boolean {
  return !!id && FISH_SLOT_SET.has(id);
}

/** Provider detection — mirrors isStepfun. Fish is inferred from a fish.audio
 *  host in the base URL so the same TTS_* trio can point at any provider. */
export function isFish(cfg: TtsConfig): boolean {
  return /(^|[./])fish\.audio\b/i.test(cfg.baseUrl);
}

/** Resolve the reference_id for a slot: an env override (TTS_VOICE_MAP) wins,
 *  otherwise the account's default from the roster. */
export function fishReferenceId(cfg: TtsConfig, slot: FishSlotId): string {
  const override = cfg.voiceMap?.[slot];
  if (override && override.trim()) return override.trim();
  return FISH_SLOT_BY_ID.get(slot)!.defaultReferenceId;
}

/** Render the roster for the CharacterDesigner prompt — same shape as
 *  formatStepfunCatalogForPrompt so the prompt builder stays symmetric. */
export function formatFishSlotCatalogForPrompt(): string {
  return FISH_SLOTS.filter((s) => s.id !== "narrator")
    .map((s) => `- ${s.id}：${s.label}`)
    .join("\n");
}

// ── Fallback slot picker ───────────────────────────────────────────────
// Age first (the roster is bucketed by age), then gender, then lead/extra —
// the same priority the user asked for (年龄、性别、主角配角). The LLM picks a
// slot directly on the live path; this scorer covers rejected/hallucinated
// picks, orphan speakers and prebaked cards without a fishSlot.

const CN_NUMERAL = "一二两三四五六七八九十百零〇";
const CN_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

/** Parse a small Chinese numeral (0–999): "二十二" → 22, "十七" → 17, "八" → 8.
 *  Consecutive digits without a unit take the last one ("十六七" → 17), which
 *  is fine for approximate ages. */
function parseCnNumber(s: string): number | null {
  if (!s) return null;
  let total = 0;
  let current = 0;
  for (const ch of s) {
    const digit = CN_DIGITS[ch];
    if (digit !== undefined) {
      current = digit;
    } else if (ch === "十") {
      total += (current || 1) * 10;
      current = 0;
    } else if (ch === "百") {
      total += (current || 1) * 100;
      current = 0;
    } else {
      return null;
    }
  }
  return total + current;
}

function ageBucket(age: number): FishAge {
  if (age <= 12) return "child";
  if (age <= 19) return "teen";
  if (age <= 34) return "young";
  if (age <= 59) return "middle";
  return "old";
}

/** Pull an explicit age out of the description (Arabic / Chinese numerals,
 *  English "around 22 years old" / "early 30s", Japanese "22歳前後"). */
function extractAge(desc: string): number | null {
  // Full-width digits → ASCII so the same patterns cover "２２岁".
  const text = desc.replace(/[０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xfee0),
  );

  // "约22岁", "70岁", "35至40岁" (takes the upper bound: 40 → middle),
  // "22歳前後".
  let m = text.match(/(\d{1,3})\s*(?:岁|歳|歲)/);
  if (m) return parseInt(m[1] ?? "", 10);
  // Arabic approximations: "20出头", "45上下", "30多岁" (+3), "20几岁" (+5).
  m = text.match(/(\d{1,3})\s*(多|几|来|余)?\s*(?:岁|歳|歲)?\s*(?:出头|上下|左右|有余|开外)/);
  if (m) return parseInt(m[1] ?? "", 10);
  m = text.match(/(\d{1,3})\s*(多|几|来|余)\s*(?:岁|歳|歲)/);
  if (m) {
    return parseInt(m[1] ?? "", 10) + (m[2] === "几" ? 5 : m[2] === "多" ? 3 : 0);
  }

  // "二十岁", "十七岁", "八岁", "十六七岁"; 几/多/来/余 are approximations:
  // "十几岁" → 15, "二十多岁" → 23, "四十来岁" → 40.
  m = text.match(
    new RegExp(`([${CN_NUMERAL}]{1,4})\\s*(多|几|来|余)?\\s*(?:岁|歳|歲)`),
  );
  if (m) {
    const base = parseCnNumber(m[1] ?? "");
    if (base !== null && base > 0) {
      if (m[2] === "几") return base + 5;
      if (m[2] === "多") return base + 3;
      return base;
    }
  }

  // "二十出头", "四十上下", "三十左右", "四十有余".
  m = text.match(
    new RegExp(`([${CN_NUMERAL}]{1,4})\\s*(?:出头|上下|左右|有余|开外)`),
  );
  if (m) {
    const v = parseCnNumber(m[1] ?? "");
    if (v !== null && v > 0) return v;
  }

  // "年近四十", "年过六旬", "不到二十", "将近三十".
  m = text.match(
    new RegExp(`(?:年近|年过|将近|接近|不到|不满|快)\\s*([${CN_NUMERAL}]{1,4})`),
  );
  if (m) {
    const v = parseCnNumber(m[1] ?? "");
    if (v !== null && v > 0) return v;
  }
  if (/年过六旬|六旬|七旬|八旬|九旬/.test(text)) return 65;

  // ── English (localized prebaked cards) ──────────────────────────────
  m = text.match(
    /\b(\d{1,3})[-\s]*(?:years?[-\s]?old|yrs?[-\s]?old|yo|years?\s+of\s+age)\b/i,
  );
  if (m) return parseInt(m[1] ?? "", 10);
  // "about 20", "around 30", "in his 40s" handled below; bare "about 20" here.
  m = text.match(
    /\b(?:about|around|approximately|roughly|nearly|close to|some)\s+(\d{1,3})\b/i,
  );
  if (m) return parseInt(m[1] ?? "", 10);
  // "early 30s" → 33, "mid 30s" → 35, "late 20s" → 28.
  m = text.match(/\b(early|mid|late|middle)[-\s]?(\d{2})s\b/i);
  if (m) {
    const base = parseInt(m[2] ?? "", 10);
    return base + (m[1] === "early" ? 3 : m[1] === "late" ? 8 : 5);
  }
  // "in her 30s", "40s".
  m = text.match(/\b(\d{2})s\b/i);
  if (m) return parseInt(m[1] ?? "", 10) + 5;

  return null;
}

function detectAge(desc: string): FishAge {
  const explicit = extractAge(desc);
  if (explicit !== null) return ageBucket(explicit);

  // 童年（约12岁及以下）。
  if (
    /童年|孩童|儿童|小孩|孩子|幼童|幼儿|幼女|幼年|男童|女童|稚童|小男孩|小女孩|小姑娘|小妹妹|小弟弟|正太|幼儿园|小学生|小学|奶声奶气|童声/.test(
      desc,
    ) ||
    /\b(child|kid|toddler|infant|little girl|little boy|schoolgirl|schoolboy|elementary school)\b/.test(
      desc,
    ) ||
    /子供|子ども|児童|幼児|小学生|園児/.test(desc)
  ) {
    return "child";
  }
  // 老年（约60岁及以上）。
  if (
    /老年|老人|老者|老妇|老妪|老翁|老丈|老太太|老爷子|老大爷|老爷爷|老奶奶|爷爷|奶奶|外公|外婆|姥姥|姥爷|老迈|苍老|年迈|年长|古稀|花甲|耄耋|高龄|白发|暮年/.test(
      desc,
    ) ||
    /\b(elderly|old man|old woman|old lady|senior|aged|grandma|grandpa|grandmother|grandfather)\b/.test(
      desc,
    ) ||
    /お年寄り|初老|老女|老爺|老婆/.test(desc)
  ) {
    return "old";
  }
  // 明确“年轻”的描述优先于“中年”里那些泛化的身份词（老师/经理/阿姨…）。
  if (/年轻|青年|小伙|姑娘|年少|风华正茂/.test(desc)) return "young";
  // 中年（约35–59岁）。
  if (
    /中年|熟女|大叔|大妈|阿姨|老师|师傅|御姐|经理|总监|教授|博士|总裁|长辈|父亲|母亲|爸爸|妈妈|叔叔|伯伯|婶婶|伯母|岳父|岳母|公公|婆婆|老成|沉稳|风韵|沧桑|贵妇|阔太/.test(
      desc,
    ) ||
    /\bmiddle[-\s]?aged\b/.test(desc) ||
    /中年|熟女/.test(desc)
  ) {
    return "middle";
  }
  // 少年（约13–19岁）。
  if (
    /少年|少女|青少年|高中生|中学生|初中生|学生|学姐|学长|学妹|学弟|妹妹|弟弟|未成年|青春期|叛逆期|青涩|稚嫩/.test(
      desc,
    ) ||
    /\b(teen|teenager|teenage|adolescent|high[-\s]?school(?:er)?)\b/.test(desc) ||
    /少年|少女|高校生|中学生|十代|思春期/.test(desc)
  ) {
    return "teen";
  }
  return "young";
}

function detectGender(desc: string): "male" | "female" {
  if (
    /女性|女声|少女|姐姐|妹妹|熟女|御姐|阿姨|奶奶|女孩|姑娘|大妈|女子|女生|女士|小姐|妈妈|母亲|老婆/.test(
      desc,
    ) ||
    /\b(female|woman|women|girl|lady|ladies|she|her|hers|mother|sister|daughter|wife|queen|princess|miss|mrs|ms)\b/.test(
      desc,
    ) ||
    /お嬢|令嬢|婦人|女子|彼女/.test(desc)
  ) {
    return "female";
  }
  if (
    /男性|男声|少年|青年|大叔|哥哥|弟弟|男人|男孩|大爷|爷爷|男子|男生|先生|公子|师傅|爸爸|父亲/.test(
      desc,
    ) ||
    /\b(male|man|men|boy|gentleman|gentlemen|he|him|his|father|brother|son|husband|king|prince|mr|sir)\b/.test(
      desc,
    ) ||
    /紳士|青年|彼|僕|俺/.test(desc)
  ) {
    return "male";
  }
  // Single-char fallbacks last: "其他" contains 他, "她们" contains 她.
  if (/她/.test(desc)) return "female";
  if (/他/.test(desc)) return "male";
  return "female";
}

function detectLead(desc: string): boolean {
  return (
    /主角|男主|女主|主人公|第一位主角|核心角色|故事中心|主要角色/.test(desc) ||
    /\b(protagonist|main character|main lead|heroine|leading lady|leading man)\b/.test(
      desc,
    ) ||
    /主人公|ヒロイン|メインキャラ|主役/.test(desc)
  );
}

/** Fallback slot picker over the LLM's 中文 voiceDescription. Age (explicit
 *  number first, then keywords) → gender → lead/extra. lead/extra defaults
 *  to 配角 (an NPC-heavy cast is the norm — the player is the protagonist)
 *  unless the description says otherwise or `role.lead` is given (the
 *  prebaked-card enricher passes its first-character-is-lead heuristic). */
export function pickFishSlot(
  description: string,
  _salt = "",
  role?: { lead?: boolean },
): FishSlotId {
  // A few legacy prebaked cards ship the unfilled CharacterDesigner prompt
  // template as their voiceDescription ("请根据角色名「…」推断其性别…").
  // It mentions the target audience (女性向 / 男性向), not the character, so
  // treat it as "no description" and let the defaults answer instead.
  const usable = /推断其性别|infer the gender|推測して|推測し|最も適した音/.test(
    description,
  )
    ? ""
    : description;
  const desc = usable.toLowerCase();
  const gender = detectGender(desc);
  const age = detectAge(desc);
  const lead = role?.lead ?? detectLead(desc);
  const prefix = gender === "male" ? "m" : "f";
  // Slot ids spell the middle bucket "mid" (m_mid_lead), not "middle".
  const ageToken = age === "middle" ? "mid" : age;
  return `${prefix}_${ageToken}_${lead ? "lead" : "extra"}` as FishSlotId;
}

export type FishProvisionOptions = {
  /** LLM-selected slot id from the CharacterDesigner; validated against the
   *  roster and ignored when out of range. */
  fishSlot?: string;
  /** Force a slot regardless of the card (used for the narrator). */
  forceSlot?: FishSlotId;
};

export async function fishProvision(
  cfg: TtsConfig,
  description: string,
  salt?: string,
  opts?: FishProvisionOptions,
): Promise<CharacterVoice> {
  let slot: FishSlotId;
  let pickedBy: "forced" | "llm" | "fallback";
  if (opts?.forceSlot) {
    slot = opts.forceSlot;
    pickedBy = "forced";
  } else if (isValidFishSlot(opts?.fishSlot)) {
    slot = opts!.fishSlot as FishSlotId;
    pickedBy = "llm";
  } else {
    slot = pickFishSlot(description, salt);
    pickedBy = "fallback";
  }
  const referenceId = fishReferenceId(cfg, slot);
  // Diagnostic: one line per provisioned voice so the dev-server log shows
  // exactly which slot / reference a character ended up with and who chose it
  // (forced narrator, LLM pick, or the keyword fallback over the description).
  console.log(
    `[fish] provision ${salt ?? "?"}: slot=${slot} by=${pickedBy}` +
      (opts?.fishSlot && opts.fishSlot !== slot
        ? ` llmId=${JSON.stringify(opts.fishSlot)}`
        : "") +
      ` ref=${referenceId} desc=${JSON.stringify((description ?? "").slice(0, 80))}`,
  );
  return {
    provider: "fish",
    referenceId,
    model: cfg.speechModel,
    mimeType: "audio/mpeg",
    slot,
  };
}

/** The narrator's voice — one fixed slot, no per-character design. */
export async function fishNarratorVoice(cfg: TtsConfig): Promise<CharacterVoice> {
  return fishProvision(cfg, "旁白", "narrator", { forceSlot: "narrator" });
}

// API routes run on Node.js, where the browser-only FileReader does not exist
// ("FileReader is not defined" made every Fish synthesis degrade to silence).
// btoa + chunked String.fromCharCode works in both Node 22 and browsers.
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Fish TTS endpoint from a base URL that may or may not end in /v1. */
function fishTtsUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  return /\/v1$/.test(base) ? `${base}/tts` : `${base}/v1/tts`;
}

export async function fishSynthesize(
  cfg: TtsConfig,
  voice: CharacterVoice,
  text: string,
  _delivery?: string,
  signal?: AbortSignal,
): Promise<{ audioBase64: string; mimeType: string }> {
  if (voice.provider !== "fish") {
    throw new Error(
      `fishSynthesize received non-fish voice (provider="${voice.provider}")`,
    );
  }

  // Same request shape as the Drama3 配音测试 project (F:\AI\AIAudio\Drama3\
  // 配音测试\工具\配音工具.py): s3-pro-free with chunk_length 200 and normal
  // latency — the long-lived reading voice, not the low-latency preview one.
  const body = {
    text,
    format: "mp3",
    mp3_bitrate: 128,
    normalize: true,
    chunk_length: 200,
    latency: "normal",
    reference_id: voice.referenceId,
  };

  const res = await fetch(fishTtsUrl(cfg.baseUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
      Authorization: `Bearer ${cfg.apiKey}`,
      model: voice.model || cfg.speechModel,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    // Mirror the reference app's friendly diagnoses so the log names the real
    // problem instead of an opaque status (a wrong key otherwise looks like a
    // generic "no sound").
    const hint =
      res.status === 401
        ? "Key 不对或已失效"
        : res.status === 402
          ? "余额不足"
          : `HTTP ${res.status}`;
    throw new Error(`Fish TTS ${hint}: ${txt.slice(0, 300)}`);
  }

  const ab = await res.arrayBuffer();
  if (ab.byteLength < 512) {
    throw new Error(`Fish TTS returned ${ab.byteLength} bytes (too short)`);
  }
  return { audioBase64: arrayBufferToBase64(ab), mimeType: "audio/mpeg" };
}
