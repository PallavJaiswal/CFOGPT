import { NextRequest, NextResponse } from "next/server";
import { AnalysisResult } from "@/lib/types";
import { callAI } from "@/lib/ai";
import { quotaExceeded, recordUsage } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = quotaExceeded(req);
  if (limited) return limited;

  const body: { result: AnalysisResult } = await req.json();
  const { result } = body;

  const anomalySummary = result.anomalies
    .slice(0, 8)
    .map(
      (a) =>
        `- [${a.method}] ${a.metric} in ${a.group}, ${a.period}: value ${a.value.toFixed(2)} vs baseline ${a.baseline.toFixed(2)} (score ${a.score.toFixed(2)}, ${a.severity})`
    )
    .join("\n");

  const performerSummary = [
    "Top regions by budget variance: " + result.topPerformers.map((p) => `${p.group} (${p.variancePct.toFixed(1)}%)`).join(", "),
    "Bottom regions by budget variance: " + result.bottomPerformers.map((p) => `${p.group} (${p.variancePct.toFixed(1)}%)`).join(", "),
  ].join("\n");

  const prompt = `You are a senior FP&A analyst writing for a CFO audience. Here is a statistically pre-processed financial dataset summary — the anomalies were already detected using z-score and IQR methods, not by you; your job is to explain them in business terms.

TOTALS:
Revenue: $${result.totals.totalRevenue.toFixed(2)}M, Budget: $${result.totals.totalBudget.toFixed(2)}M (variance ${result.totals.variancePct.toFixed(1)}%)
Avg margin: ${result.totals.avgMargin.toFixed(1)}%, Growth: ${result.totals.growthPct.toFixed(1)}%

STATISTICALLY DETECTED ANOMALIES:
${anomalySummary || "None significant"}

PERFORMER RANKING:
${performerSummary}

Respond ONLY with valid JSON, no markdown fences, no preamble, in this exact shape:
{"executive_summary": "2-3 sentences, exec tone, cite specific numbers from above","variance_analysis": ["3 short bullets on budget vs actual gaps, grounded in the totals above"],"root_causes": ["one short bullet per anomaly listed above, plausible business explanation for each — reference the region/period"],"recommendations": ["3 short, concrete, actionable bullets a CFO could approve, each tied to a specific anomaly or performer above"]}`;

  const res = await callAI(prompt, 1200);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 500 });

  const cleaned = res.text.replace(/```json|```/g, "").trim();
  try {
    const response = NextResponse.json(JSON.parse(cleaned));
    recordUsage(req, response);
    return response;
  } catch {
    return NextResponse.json({ error: "Model returned non-JSON output", raw: res.text }, { status: 500 });
  }
}
