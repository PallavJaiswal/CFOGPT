import Link from "next/link";
import {
  Radar, ScanSearch, Layers, Medal, NotebookPen, Bot, SlidersHorizontal,
  Calculator, ArrowRight, ShieldCheck,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme";

const FEATURES = [
  {
    icon: ScanSearch,
    title: "Two detection methods, not a hunch",
    body: "Z-score and IQR run on your actual revenue, budget, and expense columns. Every flag names the method and threshold that caught it.",
  },
  {
    icon: Layers,
    title: "Every number has a receipt",
    body: "Click any anomaly to see the exact rows — region, category, month — that produced it. Nothing is asserted without a source.",
  },
  {
    icon: Medal,
    title: "Ranked, not just reported",
    body: "Regions are automatically ordered by budget variance, so you know what's driving the portfolio before reading a single sentence.",
  },
  {
    icon: NotebookPen,
    title: "A memo drafted for you",
    body: "The AI layer writes CFO-ready commentary about the anomalies already found by statistics — it explains, it doesn't detect.",
  },
  {
    icon: Bot,
    title: "Ask it directly",
    body: "\"Why did the Northeast miss budget in April?\" gets an answer pulled from your uploaded numbers, not a generic guess.",
  },
  {
    icon: SlidersHorizontal,
    title: "Flex one assumption",
    body: "Move a revenue slider and watch EBITDA and margin recompute instantly, with an optional AI note on what changed.",
  },
];

const STEPS = [
  { n: "01", label: "Upload", body: "Drop a CSV of monthly revenue, budget, and expenses by region and category." },
  { n: "02", label: "Clean", body: "Duplicates dropped, nulls handled, schema checked — and the counts are shown, not hidden." },
  { n: "03", label: "Detect", body: "Z-score and IQR flag statistical outliers before any AI model sees the data." },
  { n: "04", label: "Explain", body: "The AI layer turns flagged anomalies into an executive-ready narrative." },
];

export default function Home() {
  return (
    <div className="flex-1" style={{ background: "var(--bg)" }}>
      {/* NAV */}
      <header className="border-b sticky top-0 z-10 backdrop-blur" style={{ borderColor: "var(--line)", background: "color-mix(in srgb, var(--bg) 85%, transparent)" }}>
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radar size={20} color="var(--accent)" strokeWidth={2.25} />
            <span className="font-display text-lg font-semibold" style={{ color: "var(--ink)" }}>CFOGPT</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/upload"
              className="text-sm font-medium px-4 py-2 rounded-lg transition-opacity hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              Open the app
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="border-b" style={{ borderColor: "var(--line)" }}>
        <div className="max-w-4xl mx-auto px-6 py-24 text-center">
          <div
            className="inline-flex items-center gap-2 font-mono text-xs tracking-widest uppercase mb-6 px-3 py-1.5 rounded-full"
            style={{ color: "var(--accent)", background: "var(--accent-soft)" }}
          >
            <ShieldCheck size={13} /> Statistics first, AI second
          </div>
          <h1 className="font-display text-5xl md:text-6xl font-semibold leading-[1.08]" style={{ color: "var(--ink)" }}>
            Every anomaly comes<br />with a receipt.
          </h1>
          <p className="mt-6 text-lg max-w-2xl mx-auto leading-relaxed" style={{ color: "var(--ink-soft)" }}>
            CFOGPT runs real anomaly detection on your financial data before any model touches it —
            then hands the flagged numbers to an AI layer to write the memo. No black box, no invented figures.
          </p>
          <div className="mt-9 flex items-center justify-center">
            <Link
              href="/upload"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              Get started <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-5 text-xs" style={{ color: "var(--muted)" }}>No signup. Runs entirely in this session.</div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="mb-10">
          <div className="font-mono text-xs tracking-widest uppercase" style={{ color: "var(--accent)" }}>What it does</div>
          <h2 className="font-display text-2xl md:text-3xl font-semibold mt-2" style={{ color: "var(--ink)" }}>
            Six things a spreadsheet won&apos;t do for you.
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="p-6 rounded-2xl border transition-colors"
              style={{ borderColor: "var(--line)", background: "var(--surface)" }}
            >
              <div className="inline-flex p-2.5 rounded-xl" style={{ background: "var(--accent-soft)" }}>
                <f.icon size={19} color="var(--accent)" />
              </div>
              <h3 className="font-display text-lg font-semibold mt-4" style={{ color: "var(--ink)" }}>{f.title}</h3>
              <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MATH VS AI */}
      <section className="border-t" style={{ borderColor: "var(--line)" }}>
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="grid md:grid-cols-2 gap-5">
            <div className="p-7 rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
              <Calculator size={20} color="var(--chart-blue)" />
              <h3 className="font-display text-lg font-semibold mt-4" style={{ color: "var(--ink)" }}>What&apos;s plain math</h3>
              <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>
                Data cleaning, z-score and IQR anomaly detection, performer ranking, and the linear forecast — computed
                deterministically from your uploaded numbers. Same input, same output, every time.
              </p>
            </div>
            <div className="p-7 rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
              <Bot size={20} color="var(--accent)" />
              <h3 className="font-display text-lg font-semibold mt-4" style={{ color: "var(--ink)" }}>What&apos;s AI-written</h3>
              <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>
                The executive summary, root-cause narrative, recommendations, and chat answers — all grounded in the
                statistics above and labeled as generated, never presented as fact on their own.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-t" style={{ borderColor: "var(--line)" }}>
        <div className="max-w-4xl mx-auto px-6 py-20">
          <h2 className="font-display text-2xl font-semibold text-center mb-12" style={{ color: "var(--ink)" }}>From CSV to memo, four steps</h2>
          <div className="grid md:grid-cols-4 gap-8">
            {STEPS.map((s, i) => (
              <div key={s.n} className="relative">
                <div className="font-mono text-xs" style={{ color: "var(--accent)" }}>{s.n}</div>
                <div className="font-display text-lg font-semibold mt-2" style={{ color: "var(--ink)" }}>{s.label}</div>
                <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>{s.body}</p>
                {i < STEPS.length - 1 && (
                  <div className="hidden md:block absolute top-1.5 -right-4 w-8 h-px" style={{ background: "var(--line)" }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t py-8" style={{ borderColor: "var(--line)" }}>
        <div className="max-w-6xl mx-auto px-6 flex flex-col gap-3">
          <div className="text-xs flex flex-wrap gap-2 justify-between" style={{ color: "var(--muted)" }}>
            <span>Portfolio project — not affiliated with any employer.</span>
            <span className="font-mono">Next.js · TypeScript · statistics-first AI</span>
          </div>
          <div className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
            This public demo runs AI Insights &amp; Chat on a free Groq model, capped at 2 generations per browser. The self-hosted version runs on Claude (Anthropic) with no cap — see the README to run it locally.
          </div>
        </div>
      </footer>
    </div>
  );
}
