"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, AreaChart, Area, LineChart,
} from "recharts";
import {
  TrendingUp, AlertTriangle, Medal, Bot, MessagesSquare, SlidersHorizontal, FileDown, Send, ChevronDown, ChevronUp, CheckCircle2, Download, Radar,
} from "lucide-react";
import { AnalysisResult, AIInsights, RawRow, Anomaly, HealthLevel } from "@/lib/types";
import { computeForecast } from "@/lib/stats";
import { ThemeToggle, useTheme } from "@/components/theme";
import { CHART_COLORS } from "@/lib/chart-colors";

const fmt = (n: number) => (isNaN(n) ? "—" : n.toFixed(2));
const fmtM = (n: number) => `$${fmt(n)}M`;

type Tab = "overview" | "anomalies" | "performers" | "insights" | "chat" | "scenario" | "export";

export default function ReportPage() {
  const { theme } = useTheme();
  const c = CHART_COLORS[theme];

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [source, setSource] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [expanded, setExpanded] = useState<string | null>(null);

  const [insights, setInsights] = useState<AIInsights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");

  const [chatLog, setChatLog] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [scenarioPct, setScenarioPct] = useState(0);
  const [forecastHorizon, setForecastHorizon] = useState(6);
  const forecast = useMemo(() => (result ? computeForecast(result.monthly, forecastHorizon) : []), [result, forecastHorizon]);

  useEffect(() => {
    const r = sessionStorage.getItem("cfogpt-result");
    const rw = sessionStorage.getItem("cfogpt-rows");
    const src = sessionStorage.getItem("cfogpt-source");
    if (r && rw) {
      // Syncing from sessionStorage (an external system) on mount, not deriving from props/state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResult(JSON.parse(r));
      setRows(JSON.parse(rw));
      setSource(src || "Uploaded dataset");
    }
  }, []);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatLog]);

  const scenario = useMemo(() => {
    if (!result) return null;
    const factor = 1 + scenarioPct / 100;
    const newRevenue = result.totals.totalRevenue * factor;
    const newProfit = newRevenue - result.totals.totalExpenses;
    const newMargin = newRevenue ? (newProfit / newRevenue) * 100 : 0;
    const ebitdaDelta = result.totals.totalProfit ? ((newProfit - result.totals.totalProfit) / Math.abs(result.totals.totalProfit)) * 100 : 0;
    return { newRevenue, newProfit, newMargin, ebitdaDelta };
  }, [scenarioPct, result]);

  async function generateInsights() {
    if (!result) return;
    setInsightsLoading(true);
    setInsightsError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result }),
      });
      const data = await res.json();
      if (!res.ok) { setInsightsError(data.error || "Request failed"); return; }
      setInsights(data);
    } catch {
      setInsightsError("Network error calling /api/analyze");
    } finally {
      setInsightsLoading(false);
    }
  }

  async function sendChat() {
    if (!chatInput.trim() || !result) return;
    const question = chatInput.trim();
    setChatLog((p) => [...p, { role: "user", text: question }]);
    setChatInput("");
    setChatLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, result }),
      });
      const data = await res.json();
      setChatLog((p) => [...p, { role: "ai", text: res.ok ? data.answer : `Error: ${data.error}` }]);
    } catch {
      setChatLog((p) => [...p, { role: "ai", text: "Network error calling /api/chat" }]);
    } finally {
      setChatLoading(false);
    }
  }

  function exportExcel() {
    if (!result) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(result.monthly), "Monthly");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(result.anomalies.map(a => ({ ...a, sourceRows: undefined }))), "Anomalies");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Raw Data (cleaned)");
    XLSX.writeFile(wb, "cfogpt-report.xlsx");
  }

  if (!result) {
    return (
      <div className="flex-1 flex flex-col" style={{ background: "var(--bg)" }}>
        <div className="px-6 py-4">
          <Link href="/" className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity" style={{ color: "var(--ink)" }}>
            <Radar size={18} color="var(--accent)" strokeWidth={2.25} />
            <span className="font-display text-lg font-semibold">CFOGPT</span>
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center px-6 py-24 text-center">
          <div>
            <p className="text-sm" style={{ color: "var(--ink-soft)" }}>No dataset loaded yet.</p>
            <Link href="/upload" className="inline-block mt-4 px-5 py-2.5 rounded-lg text-sm font-semibold" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
              Upload data
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const TABS: { id: Tab; label: string; icon: typeof TrendingUp }[] = [
    { id: "overview", label: "Overview", icon: TrendingUp },
    { id: "anomalies", label: `Anomalies (${result.anomalies.length})`, icon: AlertTriangle },
    { id: "performers", label: "Performers", icon: Medal },
    { id: "insights", label: "AI Insights", icon: Bot },
    { id: "chat", label: "Ask AI", icon: MessagesSquare },
    { id: "scenario", label: "Scenario & Forecast", icon: SlidersHorizontal },
    { id: "export", label: "Export", icon: FileDown },
  ];

  return (
    <div className="flex-1" style={{ background: "var(--bg)" }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
        <div className="max-w-6xl mx-auto px-6 py-6 flex justify-between items-end no-print">
          <div>
            <div className="font-mono text-xs tracking-widest uppercase" style={{ color: "var(--accent)" }}>Statistics-first analysis</div>
            <Link href="/" className="inline-flex items-center gap-2 mt-1 hover:opacity-80 transition-opacity">
              <Radar size={18} color="var(--accent)" strokeWidth={2.25} />
              <h1 className="font-display text-2xl font-semibold" style={{ color: "var(--ink)" }}>CFOGPT Report</h1>
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right font-mono text-xs" style={{ color: "var(--muted)" }}>{rows.length} rows · {source}</div>
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b no-print" style={{ borderColor: "var(--line)", background: "var(--bg)" }}>
        <div className="max-w-6xl mx-auto px-6 flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="px-4 py-3.5 text-sm font-medium flex items-center gap-2 border-b-2 whitespace-nowrap"
              style={{ borderColor: tab === t.id ? "var(--accent)" : "transparent", color: tab === t.id ? "var(--ink)" : "var(--muted)" }}
            >
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Data quality strip - always visible */}
        <div className="grid grid-cols-4 gap-3 mb-8 text-xs font-mono no-print">
          <div className="p-3 rounded-lg border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div style={{ color: "var(--muted)" }}>ROWS IN → OUT</div>
            <div className="text-sm mt-1" style={{ color: "var(--ink)" }}>{result.cleaning.rowsIn} → {result.cleaning.rowsOut}</div>
          </div>
          <div className="p-3 rounded-lg border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div style={{ color: "var(--muted)" }}>DUPLICATES REMOVED</div>
            <div className="text-sm mt-1" style={{ color: "var(--ink)" }}>{result.cleaning.duplicatesRemoved}</div>
          </div>
          <div className="p-3 rounded-lg border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div style={{ color: "var(--muted)" }}>NULLS HANDLED</div>
            <div className="text-sm mt-1" style={{ color: "var(--ink)" }}>{result.cleaning.nullsHandled}</div>
          </div>
          <div className="p-3 rounded-lg border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div style={{ color: "var(--muted)" }}>SCHEMA ISSUES</div>
            <div className="text-sm mt-1" style={{ color: "var(--ink)" }}>{result.cleaning.schemaIssues.length || "None"}</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-8 no-print">
          <HealthDot label="Revenue vs Budget" level={result.health.revStatus} />
          <HealthDot label="Profit Margin" level={result.health.marginStatus} />
          <HealthDot label="Growth Trend" level={result.health.growthStatus} />
          <HealthDot label="Marketing Spend" level={result.health.mktStatus} />
        </div>

        {tab === "overview" && (
          <>
            <div className="grid grid-cols-4 gap-4 mb-6">
              <KpiCard label="Total Revenue" value={fmtM(result.totals.totalRevenue)} sub={`${result.totals.variancePct >= 0 ? "+" : ""}${fmt(result.totals.variancePct)}% vs budget`} good={result.totals.variancePct >= 0} />
              <KpiCard label="Avg Margin" value={`${fmt(result.totals.avgMargin)}%`} sub={`EBITDA ${fmtM(result.totals.totalProfit)}`} />
              <KpiCard label="Growth" value={`${result.totals.growthPct >= 0 ? "+" : ""}${fmt(result.totals.growthPct)}%`} sub="first vs last month" good={result.totals.growthPct >= 0} />
              <KpiCard label="Anomalies Found" value={String(result.anomalies.length)} sub={`${result.anomalies.filter(a => a.severity === "high").length} high severity`} />
            </div>

            <Panel title="Revenue vs Budget">
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={result.monthly}>
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: c.tick }} axisLine={{ stroke: c.axis }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: c.tick }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 13, borderRadius: 8, border: `1px solid ${c.tooltipBorder}`, background: c.tooltipBg, color: theme === "dark" ? "#fff" : "#0b0b0b" }} />
                  <Legend wrapperStyle={{ fontSize: 12.5, color: c.tick }} />
                  <Bar dataKey="revenue" fill={c.violet} name="Revenue ($M)" radius={[3, 3, 0, 0]} />
                  <Line type="monotone" dataKey="budget" stroke={c.gold} strokeWidth={2.5} name="Budget ($M)" dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </Panel>

            <Panel title="Expenses Trend">
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={result.monthly}>
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: c.tick }} axisLine={{ stroke: c.axis }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: c.tick }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 13, borderRadius: 8, border: `1px solid ${c.tooltipBorder}`, background: c.tooltipBg, color: theme === "dark" ? "#fff" : "#0b0b0b" }} />
                  <Area type="monotone" dataKey="expenses" stroke={c.red} fill={c.red + "22"} strokeWidth={2} name="Expenses ($M)" />
                </AreaChart>
              </ResponsiveContainer>
            </Panel>
          </>
        )}

        {tab === "anomalies" && (
          <Panel title={`Statistically detected anomalies (${result.anomalies.length})`}>
            {result.anomalies.length === 0 && <EmptyHint text="No anomalies crossed the z-score / IQR thresholds." />}
            <div className="flex flex-col gap-2">
              {result.anomalies.map((a) => (
                <AnomalyRow key={a.id} a={a} expanded={expanded === a.id} onToggle={() => setExpanded(expanded === a.id ? null : a.id)} />
              ))}
            </div>
          </Panel>
        )}

        {tab === "performers" && (
          <>
            <Panel title="Top performers (revenue vs budget)">
              <PerformerTable rows={result.topPerformers} positive />
            </Panel>
            <Panel title="Bottom performers (revenue vs budget)">
              <PerformerTable rows={result.bottomPerformers} positive={false} />
            </Panel>
          </>
        )}

        {tab === "insights" && (
          <Panel title="AI Executive Insights" action={
            <button onClick={generateInsights} disabled={insightsLoading} className="btn-primary no-print">
              <Bot size={14} /> {insightsLoading ? "Analyzing…" : insights ? "Regenerate" : "Generate Insights"}
            </button>
          }>
            {!insights && !insightsLoading && !insightsError && <EmptyHint text='Click "Generate Insights" — the AI layer will explain the statistically-detected anomalies above and write executive commentary.' />}
            {insightsLoading && <EmptyHint text="Reading the anomaly report and drafting commentary…" />}
            {insightsError && <div className="text-sm p-3 rounded-md" style={{ background: "color-mix(in srgb, var(--bad) 14%, transparent)", color: "var(--bad)" }}>{insightsError}</div>}
            {insights && (
              <>
                <InsightBlock title="Executive Summary"><ExecText>{insights.executive_summary}</ExecText></InsightBlock>
                <InsightBlock title="Variance Analysis"><BulletList items={insights.variance_analysis} /></InsightBlock>
                <InsightBlock title="Root Causes"><BulletList items={insights.root_causes} /></InsightBlock>
                <InsightBlock title="Recommendations"><BulletList items={insights.recommendations} icon={<CheckCircle2 size={14} color="var(--good)" />} /></InsightBlock>
              </>
            )}
          </Panel>
        )}

        {tab === "chat" && (
          <div className="chat-box">
            <div className="chat-log">
              {chatLog.length === 0 && <EmptyHint text="Ask about revenue, margin, variances, or any anomaly above — answers are grounded in your data." />}
              {chatLog.map((m, i) => <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>)}
              {chatLoading && <div className="chat-msg ai">Thinking…</div>}
              <div ref={chatEndRef} />
            </div>
            <div className="chat-input-row">
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Why did the Northeast miss budget in April?" />
              <button className="btn-primary" onClick={sendChat} disabled={chatLoading}><Send size={14} /></button>
            </div>
          </div>
        )}

        {tab === "scenario" && scenario && (
          <Panel title="Revenue Scenario">
            <input type="range" min={-20} max={30} value={scenarioPct} onChange={(e) => setScenarioPct(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            <div className="flex justify-between text-xs font-mono mt-1" style={{ color: "var(--muted)" }}>
              <span>-20%</span><span className="text-base font-semibold" style={{ color: "var(--ink)" }}>{scenarioPct > 0 ? "+" : ""}{scenarioPct}%</span><span>+30%</span>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-6">
              <KpiCard label="Projected Revenue" value={fmtM(scenario.newRevenue)} />
              <KpiCard label="Projected EBITDA" value={fmtM(scenario.newProfit)} sub={`${scenario.ebitdaDelta >= 0 ? "+" : ""}${fmt(scenario.ebitdaDelta)}% vs base`} good={scenario.ebitdaDelta >= 0} />
              <KpiCard label="Projected Margin" value={`${fmt(scenario.newMargin)}%`} />
            </div>
          </Panel>
        )}

        {tab === "scenario" && (
          <Panel title="Revenue Forecast" action={
            <select className="no-print" value={forecastHorizon} onChange={(e) => setForecastHorizon(Number(e.target.value))} style={{ fontSize: 12.5, padding: "5px 8px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--surface)", color: "var(--ink)" }}>
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
            </select>
          }>
            <ResponsiveContainer width="100%" height={230}>
              <LineChart data={forecast}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: c.tick }} axisLine={{ stroke: c.axis }} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: c.tick }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 13, borderRadius: 8, border: `1px solid ${c.tooltipBorder}`, background: c.tooltipBg, color: theme === "dark" ? "#fff" : "#0b0b0b" }} />
                <Legend wrapperStyle={{ fontSize: 12.5, color: c.tick }} />
                <Line type="monotone" dataKey="actual" stroke={c.violet} strokeWidth={2.5} name="Actual" dot={{ r: 3 }} connectNulls={false} />
                <Line type="monotone" dataKey="projected" stroke={c.gold} strokeWidth={2.5} strokeDasharray="5 4" name="Projected" dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
            <p className="text-xs mt-2" style={{ color: "var(--muted)" }}>Simple linear regression on monthly revenue — plain math, no AI involved.</p>
          </Panel>
        )}

        {tab === "export" && (
          <Panel title="Export">
            <div className="flex gap-3 no-print">
              <button className="btn-primary" onClick={() => window.print()}><Download size={14} /> Print / Save as PDF</button>
              <button className="btn-secondary" onClick={exportExcel}><FileDown size={14} /> Download Excel (.xlsx)</button>
            </div>
            <p className="text-xs mt-4" style={{ color: "var(--muted)" }}>PDF export uses your browser&apos;s print dialog — choose &quot;Save as PDF&quot; as the destination for a clean report file. Excel export includes monthly data, anomalies, and the cleaned raw dataset on separate sheets.</p>
          </Panel>
        )}
      </div>

      <style jsx global>{`
        .btn-primary { background: var(--accent); color: var(--accent-ink); border: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; }
        .btn-primary:disabled { opacity: 0.5; }
        .btn-secondary { background: var(--surface); color: var(--ink); border: 1px solid var(--line); padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; }
        .chat-box { display: flex; flex-direction: column; height: 460px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
        .chat-log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .chat-msg { max-width: 78%; padding: 10px 13px; border-radius: 10px; font-size: 13.5px; line-height: 1.5; }
        .chat-msg.user { align-self: flex-end; background: var(--accent); color: var(--accent-ink); }
        .chat-msg.ai { align-self: flex-start; background: var(--surface-2); color: var(--ink); }
        .chat-input-row { display: flex; gap: 8px; padding: 12px; border-top: 1px solid var(--line); }
        .chat-input-row input { flex: 1; border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font-size: 13.5px; background: var(--bg); color: var(--ink); }
        .chat-input-row input:focus { outline: none; border-color: var(--accent); }
      `}</style>
    </div>
  );
}

function KpiCard({ label, value, sub, good }: { label: string; value: string; sub?: string; good?: boolean }) {
  return (
    <div className="p-4 rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
      <div className="font-mono text-[10.5px] tracking-widest uppercase" style={{ color: "var(--muted)" }}>{label}</div>
      <div className="font-display text-2xl font-semibold mt-1" style={{ color: "var(--ink)" }}>{value}</div>
      {sub && <div className="text-xs mt-1 font-mono" style={{ color: good === undefined ? "var(--muted)" : good ? "var(--good)" : "var(--bad)" }}>{sub}</div>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="p-5 rounded-2xl border mb-6" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
      <div className="flex justify-between items-center mb-4">
        <div className="font-mono text-[10.5px] tracking-widest uppercase" style={{ color: "var(--muted)" }}>{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}

function HealthDot({ label, level }: { label: string; level: HealthLevel }) {
  const color = level === "green" ? "var(--good)" : level === "yellow" ? "var(--warn)" : "var(--bad)";
  return (
    <div className="p-3 rounded-lg border flex items-center justify-between" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
      <span className="text-xs" style={{ color: "var(--ink-soft)" }}>{label}</span>
      <span style={{ width: 9, height: 9, borderRadius: 9999, background: color, display: "inline-block" }} />
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <div className="text-sm text-center py-8" style={{ color: "var(--muted)" }}>{text}</div>;
}

function ExecText({ children }: { children: string }) {
  return <div className="font-display text-[15px] leading-relaxed p-4 rounded-lg" style={{ background: "var(--accent-soft)", borderLeft: "3px solid var(--accent)", color: "var(--ink)" }}>{children}</div>;
}

function BulletList({ items, icon }: { items: string[]; icon?: React.ReactNode }) {
  return (
    <ul className="flex flex-col gap-2 mt-2">
      {items?.map((b, i) => (
        <li key={i} className="text-[13.5px] flex items-start gap-2" style={{ color: "var(--ink)" }}>
          {icon || <span style={{ color: "var(--accent)" }}>—</span>} <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

function InsightBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="font-display text-base font-semibold mb-2" style={{ color: "var(--ink)" }}>{title}</h3>
      {children}
    </div>
  );
}

function AnomalyRow({ a, expanded, onToggle }: { a: Anomaly; expanded: boolean; onToggle: () => void }) {
  return (
    <div className="border rounded-lg overflow-hidden" style={{ borderColor: "var(--line)" }}>
      <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3 text-left" style={{ background: "var(--surface)" }}>
        <div className="flex items-center gap-3">
          <span
            className="text-[10px] font-mono px-2 py-0.5 rounded-full"
            style={{
              background: a.severity === "high" ? "color-mix(in srgb, var(--bad) 16%, transparent)" : "color-mix(in srgb, var(--warn) 20%, transparent)",
              color: a.severity === "high" ? "var(--bad)" : "var(--warn)",
            }}
          >
            {a.severity.toUpperCase()}
          </span>
          <span className="text-sm font-medium" style={{ color: "var(--ink)" }}>{a.metric} · {a.group} · {a.period}</span>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>[{a.method}] score {a.score.toFixed(2)}</span>
        </div>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {expanded && (
        <div className="px-4 py-3 border-t" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
          <div className="text-xs font-mono mb-2" style={{ color: "var(--muted)" }}>
            value {a.value.toFixed(3)} vs baseline {a.baseline.toFixed(3)} · threshold {a.threshold}
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ color: "var(--muted)" }}>
                <th className="text-left py-1">Date</th><th className="text-left">Region</th><th className="text-left">Category</th><th className="text-right">Revenue</th><th className="text-right">Expenses</th>
              </tr>
            </thead>
            <tbody>
              {a.sourceRows.map((r, i) => (
                <tr key={i} className="border-t" style={{ borderColor: "var(--line)", color: "var(--ink)" }}>
                  <td className="py-1 font-mono">{r.date}</td><td>{r.region}</td><td>{r.category}</td>
                  <td className="text-right font-mono">{r.revenue.toFixed(2)}</td><td className="text-right font-mono">{r.expenses.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PerformerTable({ rows, positive }: { rows: { group: string; revenue: number; budget: number; variancePct: number }[]; positive: boolean }) {
  void positive;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr style={{ color: "var(--muted)" }} className="text-xs font-mono">
          <th className="text-left py-2">Region</th><th className="text-right">Revenue</th><th className="text-right">Budget</th><th className="text-right">Variance</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.group} className="border-t" style={{ borderColor: "var(--line)", color: "var(--ink)" }}>
            <td className="py-2 font-medium">{r.group}</td>
            <td className="text-right font-mono">{fmtM(r.revenue)}</td>
            <td className="text-right font-mono">{fmtM(r.budget)}</td>
            <td className="text-right font-mono" style={{ color: r.variancePct >= 0 ? "var(--good)" : "var(--bad)" }}>{r.variancePct >= 0 ? "+" : ""}{r.variancePct.toFixed(1)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
