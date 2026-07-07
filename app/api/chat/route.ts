import { NextRequest, NextResponse } from "next/server";
import { AnalysisResult } from "@/lib/types";
import { callAI } from "@/lib/ai";
import { quotaExceeded, recordUsage } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = quotaExceeded(req);
  if (limited) return limited;

  const { question, result }: { question: string; result: AnalysisResult } = await req.json();

  const monthlyTable = result.monthly
    .map((m) => `${m.label}: revenue $${m.revenue.toFixed(2)}M, budget $${m.budget.toFixed(2)}M, expenses $${m.expenses.toFixed(2)}M, margin ${m.margin.toFixed(1)}%`)
    .join("\n");
  const anomalyTable = result.anomalies
    .slice(0, 10)
    .map((a) => `${a.group} / ${a.period}: ${a.metric} ${a.value.toFixed(2)} vs baseline ${a.baseline.toFixed(2)} (${a.severity})`)
    .join("\n");

  const prompt = `You are a finance data assistant. Answer ONLY using the dataset below — never invent numbers that aren't derivable from it. If the data can't answer the question, say so plainly.

MONTHLY DATA:
${monthlyTable}

DETECTED ANOMALIES:
${anomalyTable}

TOP PERFORMERS: ${result.topPerformers.map((p) => `${p.group} (${p.variancePct.toFixed(1)}%)`).join(", ")}
BOTTOM PERFORMERS: ${result.bottomPerformers.map((p) => `${p.group} (${p.variancePct.toFixed(1)}%)`).join(", ")}

Question: ${question}

Give a concise answer (2-4 sentences), citing specific figures.`;

  const res = await callAI(prompt, 500);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 500 });

  const response = NextResponse.json({ answer: res.text });
  recordUsage(req, response);
  return response;
}
