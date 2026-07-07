import { NextRequest, NextResponse } from "next/server";
import { resolveProvider } from "./ai";

const COOKIE_NAME = "cfogpt_ai_uses";
const FREE_LIMIT = 2;
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Only the public Groq demo is capped — the local Anthropic path (your own key) is unlimited. */
function isCapped(): boolean {
  return resolveProvider() === "groq";
}

/** Returns a 429 response if this browser already used its free AI generations, otherwise null. */
export function quotaExceeded(req: NextRequest): NextResponse | null {
  if (!isCapped()) return null;

  const used = Number(req.cookies.get(COOKIE_NAME)?.value ?? "0");
  if (used >= FREE_LIMIT) {
    return NextResponse.json(
      {
        error: `This public demo is limited to ${FREE_LIMIT} AI generations per browser (it runs on a shared free Groq key). Clone the repo and run it locally with your own API key for unlimited use.`,
      },
      { status: 429 }
    );
  }
  return null;
}

/** Call after a successful AI call to increment this browser's usage count. */
export function recordUsage(req: NextRequest, res: NextResponse): void {
  if (!isCapped()) return;

  const used = Number(req.cookies.get(COOKIE_NAME)?.value ?? "0");
  res.cookies.set(COOKIE_NAME, String(used + 1), {
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
}
