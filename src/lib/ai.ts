/**
 * AI adapter — OpenAI-compatible chat completions. Default provider is
 * MegahAI (https://megahai.onrender.com/v1, unified app-wide key in Settings;
 * model defaults to "auto" and can be set to e.g. "auto:code"); a signed-in
 * user with their own OpenAI-compatible config (Settings AI page) uses their own
 * endpoint/key/model instead. Resolution is per call via opts.userId.
 */

const MEGAHAI_BASE_URL =
  process.env.MEGAHAI_BASE_URL || "https://megahai.onrender.com/v1";
const DEFAULT_MEGAHAI_MODEL = "auto";

export type ResolvedAi = {
  provider: "megahai" | "openai";
  baseUrl: string;
  apiKey: string;
  model: string;
  byok: boolean;
};

/** Resolve which provider/key/model a call should use for this user. */
export async function resolveAi(userId?: string | null): Promise<ResolvedAi> {
  const { getSetting } = await import("@/lib/settings");
  if (userId) {
    const { getStoredAiConfig, normalizeBaseUrl, decryptStoredKey, DEFAULT_OPENAI_MODEL } =
      await import("@/lib/user-ai");
    const stored = await getStoredAiConfig(userId);
    if (stored?.provider === "openai") {
      const key = stored.apiKeyEnc ? await decryptStoredKey(stored.apiKeyEnc) : null;
      if (!key) {
        throw new AIConfigError(
          "Your OpenAI-compatible API key is missing. Add it in Settings -> AI."
        );
      }
      return {
        provider: "openai",
        baseUrl: normalizeBaseUrl(stored.baseUrl),
        apiKey: key,
        model: stored.model?.trim() || DEFAULT_OPENAI_MODEL,
        byok: true,
      };
    }
  }
  const key = await getSetting("MEGAHAI_API_KEY");
  if (!key) {
    throw new AIConfigError(
      "MEGAHAI_API_KEY is not set. Add it in Settings or as an env var."
    );
  }
  return {
    provider: "megahai",
    baseUrl: MEGAHAI_BASE_URL,
    apiKey: key,
    model: (await getSetting("MEGAHAI_MODEL")) || DEFAULT_MEGAHAI_MODEL,
    byok: false,
  };
}

/** Model a call will use (BYOK model for BYOK users, else MegahAI setting). */
export async function getModel(userId?: string | null): Promise<string> {
  if (userId) {
    const { getStoredAiConfig, DEFAULT_OPENAI_MODEL } = await import("@/lib/user-ai");
    const stored = await getStoredAiConfig(userId);
    if (stored?.provider === "openai") {
      return stored.model?.trim() || DEFAULT_OPENAI_MODEL;
    }
  }
  const { getSetting } = await import("@/lib/settings");
  return (await getSetting("MEGAHAI_MODEL")) || DEFAULT_MEGAHAI_MODEL;
}

/**
 * Vision model for the upload front door (plan §4): the VISION_MODEL
 * override when set, otherwise the same model the analysis already uses
 * (the user's BYOK model, or MegahAI's model).
 */
export async function getVisionModel(userId?: string | null): Promise<string> {
  const { getSetting } = await import("@/lib/settings");
  return (await getSetting("VISION_MODEL")) || (await getModel(userId));
}

/** Provider/model labels for stored analysis records. */
export async function getAiProviderInfo(
  userId?: string | null
): Promise<{ provider: "megahai" | "openai"; model: string }> {
  const resolved = await resolveAi(userId);
  return { provider: resolved.provider, model: resolved.model };
}

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  // String for text-only calls (existing behaviour); parts for vision
  // calls, where image parts carry data-URL frames.
  content: string | ChatContentPart[];
};

export class AIConfigError extends Error {}

/**
 * Turn a chat() failure into a short, user-facing diagnosis. The MegahAI
 * error carries its HTTP status ("megahai API error 401: ..."), which is
 * the difference between a rejected key and a dead model — the two things
 * the user can actually fix in Settings. Returns a plain message, never
 * the raw upstream body.
 */
export function aiErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : "";
  if (msg.includes("Your OpenAI-compatible API key is missing")) {
    return "Your OpenAI-compatible API key is missing. Add it in Settings.";
  }
  if (msg.includes("MEGAHAI_API_KEY is not set")) {
    return "No MegahAI API key is set. Add one in Settings → MegahAI API Key.";
  }
  const oa = msg.match(/openai API error (\d+)/);
  if (oa) {
    const status = oa[1];
    const tried = msg.match(/\(model ([^)]+)\)/)?.[1];
    if (status === "401")
      return "Your AI provider rejected the API key (401). Check the key in Settings.";
    if (status === "404")
      return `Your AI provider doesn't offer that model (404${tried ? ` — tried '${tried}'` : ""}). Check the model name in Settings.`;
    if (status === "429")
      return "Your AI provider rate limit (429). Wait a minute and try again.";
    return `Your AI provider returned an error (${status}${tried ? ` — tried '${tried}'` : ""}). Check the base URL, key and model in Settings.`;
  }
  const m = msg.match(/megahai API error (\d+)/i);
  // The model the server actually tried — naming it is the difference
  // between "the save is ignored" and "that model is dead on this key".
  const tried = msg.match(/\(model ([^)]+)\)/)?.[1];
  if (m) {
    const status = m[1];
    if (status === "401")
      return "MegahAI rejected the API key (401). The key in Settings is wrong — copy a fresh unified key from the MegahAI dashboard → Keys page.";
    if (status === "404")
      return `MegahAI doesn't offer that model (404 — tried '${tried ?? "unknown"}'). Try 'auto' or another model in Settings — check the MegahAI dashboard → Models for the current list.`;
    if (status === "410")
      return `MegahAI retired that model (410 — tried '${tried ?? "unknown"}'). Pick a current model in Settings — check the MegahAI dashboard → Models for the current list.`;
    if (status === "429")
      return "MegahAI rate limit (429). Wait a minute and try again.";
    return `MegahAI returned an error (${status}${tried ? ` — tried '${tried}'` : ""}). Try again, and check the key and model in Settings if it keeps failing.`;
  }
  return "The AI is unavailable right now — the AI service is down. Check the MegahAI API key in Settings.";
}

export async function chat(
  messages: ChatMessage[],
  opts: {
    temperature?: number;
    maxTokens?: number;
    /** Override the model for this call (vision calls use getVisionModel). */
    model?: string;
    /** Abort timeout in ms (vision calls use a 20s cap per plan §4). */
    timeoutMs?: number;
    /** Signed-in user whose BYOK OpenAI-compatible config should be used. */
    userId?: string | null;
  } = {}
): Promise<string> {
  const resolved = await resolveAi(opts.userId);
  const mdl = opts.model ?? resolved.model;

  const res = await fetch(`${resolved.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resolved.apiKey}`,
    },
    body: JSON.stringify({
      model: mdl,
      messages,
      temperature: opts.temperature ?? 1.0,
      max_tokens: opts.maxTokens ?? 2000,
      stream: false,
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `${resolved.provider} API error ${res.status} (model ${mdl}): ${body.slice(0, 500) || res.statusText}`
    );
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error(`${resolved.provider} API returned an empty response.`);
  }
  return content;
}

/**
 * Streaming chat helper — yields content tokens as they arrive (SSE).
 */
export async function* chatStream(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; userId?: string | null } = {}
): AsyncGenerator<string> {
  const resolved = await resolveAi(opts.userId);
  const mdl = resolved.model;

  const res = await fetch(`${resolved.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resolved.apiKey}`,
    },
    body: JSON.stringify({
      model: mdl,
      messages,
      temperature: opts.temperature ?? 1.0,
      max_tokens: opts.maxTokens ?? 2000,
      stream: true,
    }),
    signal: AbortSignal.timeout(300_000),
  });

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `${resolved.provider} API error ${res.status}: ${body.slice(0, 500) || res.statusText}`
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload);
        const token = json?.choices?.[0]?.delta?.content;
        if (typeof token === "string" && token) yield token;
      } catch {
        // skip malformed SSE lines
      }
    }
  }
}

/**
 * Chat helper that expects the model to return JSON.
 * Tolerates markdown code fences and stray prose around the JSON.
 */
export async function chatJson<T>(
  messages: ChatMessage[],
  opts: {
    temperature?: number;
    maxTokens?: number;
    userId?: string | null;
    timeoutMs?: number;
    model?: string;
  } = {}
): Promise<T> {
  const raw = await chat(messages, opts);
  return parseJsonLoose<T>(raw);
}

export function parseJsonLoose<T>(raw: string): T {
  // Strip markdown code fences like ```json ... ```
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let text = fence ? fence[1] : raw;

  // Trim to the outermost JSON object/array if there's stray prose
  const firstObj = text.indexOf("{");
  const firstArr = text.indexOf("[");
  const start =
    firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)
      ? firstArr
      : firstObj;
  if (start > 0) text = text.slice(start);
  const lastObj = text.lastIndexOf("}");
  const lastArr = text.lastIndexOf("]");
  const end = Math.max(lastObj, lastArr);
  if (end !== -1) text = text.slice(0, end + 1);

  try {
    return JSON.parse(text) as T;
  } catch {
    // Model output may be malformed (trailing commas) or truncated
    // mid-JSON (hit max_tokens). Sanitize, then repair.
    console.error(
      "[ai] JSON parse failed — raw model output:\n",
      text.slice(0, 2000)
    );
    const sanitized = text.replace(/,\s*([}\]])/g, "$1");
    const repaired = repairTruncatedJson(sanitized);
    return JSON.parse(repaired) as T;
  }
}

/**
 * Best-effort repair of JSON truncated mid-stream: tracks string state and
 * brace/bracket nesting, then closes everything in reverse order. Drops a
 * trailing incomplete value (e.g. a half-written object) first.
 */
function repairTruncatedJson(text: string): string {
  // Drop a trailing incomplete segment after the last complete top-level element
  let cut = text;
  const lastComplete = Math.max(
    cut.lastIndexOf("},"),
    cut.lastIndexOf("}, ") > -1 ? cut.lastIndexOf("}, ") : -1,
    cut.lastIndexOf("}\n"),
    cut.lastIndexOf("}")
  );
  if (cut.trimEnd().endsWith(",")) {
    cut = cut.trimEnd().slice(0, -1);
  } else if (lastComplete > -1 && !cut.slice(0, lastComplete + 1).includes("]")) {
    // keep as-is; the closing logic below handles the rest
  }

  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (const ch of cut) {
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      if (inString) escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") stack.pop();
  }

  let repaired = cut.trimEnd();
  if (repaired.endsWith(",")) repaired = repaired.slice(0, -1);
  if (inString) repaired += '"';
  while (stack.length > 0) {
    repaired += stack.pop() === "{" ? "}" : "]";
  }
  return repaired;
}
