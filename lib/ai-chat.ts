// Server-side OpenAI-compatible chat completion via ai.marban.lol.
// The API key is read from the environment inside this helper only
// (AI_MARBAN_API_KEY) and is never exposed to client code.

export interface AiChatResult {
  ok: boolean;
  status: number;
  statusText: string;
  text: string | null;
}

const AI_MARBAN_BASE_URL = "https://ai.marban.lol/v1";

export async function aiChatCompletion(
  prompt: string,
  opts?: { temperature?: number; maxTokens?: number }
): Promise<AiChatResult> {
  const apiKey = process.env.AI_MARBAN_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      statusText: "AI_MARBAN_API_KEY not configured",
      text: null,
    };
  }

  try {
    const response = await fetch(`${AI_MARBAN_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "auto",
        messages: [{ role: "user", content: prompt }],
        ...(opts?.temperature !== undefined
          ? { temperature: opts.temperature }
          : {}),
        ...(opts?.maxTokens !== undefined
          ? { max_tokens: opts.maxTokens }
          : {}),
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        statusText: response.statusText,
        text: null,
      };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data?.choices?.[0]?.message?.content || null;
    return { ok: true, status: response.status, statusText: response.statusText, text };
  } catch (error) {
    console.error("AI chat completion error:", error);
    return { ok: false, status: 500, statusText: "AI chat completion failed", text: null };
  }
}
