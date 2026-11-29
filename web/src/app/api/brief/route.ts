// Writes the board action brief with Grok (xAI), using only numbers EcoWard already computed.
// Needs XAI_API_KEY set in Vercel (Project → Settings → Environment Variables). Optional XAI_MODEL.
// If the key is missing or the call fails, the client falls back to the built-in template.
import { NextResponse } from "next/server";

const MODEL = process.env.XAI_MODEL || "grok-4.7";
export const maxDuration = 60;

const SYSTEM = `You are EcoWard's briefing assistant. You write short, plain-English action briefs for a regional health authority board.
Rules:
- Use ONLY the numbers in the JSON you are given. Never invent, round differently, or add new figures.
- Keep four sections with these exact headings: "1. What the data show", "2. What the AI predicts", "3. Recommended plan", "4. Guardrails & what to validate locally".
- Clearly separate observed data, AI forecasts, and scenario assumptions. Scenario results are conditional, not predictions.
- Explain forecast drivers as signals the model relied on, never as proven causes.
- Tie the plan to SDG 12 (resource efficiency, hazardous waste, recycling) in one sentence.
- Max 230 words. Bullets, no markdown bold, no preamble. End with: "Synthetic data — organisers' simulated scenario, not real-world performance."`;

export async function POST(req: Request) {
  const key = process.env.XAI_API_KEY;
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 503 });
  let facts: unknown;
  try { facts = await req.json(); } catch { return NextResponse.json({ error: "bad-json" }, { status: 400 }); }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 50000);
  try {
    const r = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 600,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Write the action brief for this region.\n\n${JSON.stringify(facts, null, 1)}` },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300);
      console.error("xai error", r.status, detail);
      return NextResponse.json({ error: `upstream-${r.status}`, detail }, { status: 502 });
    }
    const j = await r.json();
    const text: string | undefined = j?.choices?.[0]?.message?.content;
    if (!text) return NextResponse.json({ error: "empty" }, { status: 502 });
    return NextResponse.json({ text, model: MODEL });
  } catch (e) {
    console.error("xai call failed", e);
    return NextResponse.json({ error: "failed", detail: String((e as Error)?.name || e) }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
