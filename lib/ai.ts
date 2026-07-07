type AIResult = { text: string; error: string | null };

const GROQ_MODEL = "llama-3.3-70b-versatile";
const ANTHROPIC_MODEL = "claude-sonnet-4-6";

export function resolveProvider(): "anthropic" | "groq" {
  const configured = process.env.AI_PROVIDER?.toLowerCase();
  if (configured === "anthropic" || configured === "groq") return configured;
  return process.env.ANTHROPIC_API_KEY ? "anthropic" : "groq";
}

async function callAnthropic(prompt: string, maxTokens: number): Promise<AIResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { text: "", error: "ANTHROPIC_API_KEY is not set. Add it to .env.local (see README)." };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) return { text: "", error: `Anthropic API error: ${await res.text()}` };

  const data = await res.json();
  const text = (data.content || [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
    .join("\n");
  return { text, error: null };
}

async function callGroq(prompt: string, maxTokens: number): Promise<AIResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return { text: "", error: "GROQ_API_KEY is not set. Add it to .env.local (see README)." };

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) return { text: "", error: `Groq API error: ${await res.text()}` };

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "";
  return { text, error: null };
}

// Picks Anthropic when AI_PROVIDER=anthropic (or it's unset but an Anthropic
// key is present), otherwise falls back to Groq. Keep AI_PROVIDER unset and
// only GROQ_API_KEY defined on public deployments so an Anthropic key is
// never required — or referenced — there.
export async function callAI(prompt: string, maxTokens: number): Promise<AIResult> {
  return resolveProvider() === "anthropic" ? callAnthropic(prompt, maxTokens) : callGroq(prompt, maxTokens);
}
