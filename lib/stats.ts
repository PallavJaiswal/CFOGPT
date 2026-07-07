import { RawRow, CleaningReport, MonthlyPoint, Anomaly, PerformerRow, AnalysisResult, HealthStatus, ForecastPoint } from "./types";

const REQUIRED_COLUMNS = ["date", "region", "category", "revenue", "budget", "expenses"];

// ---------- 1. Cleaning ----------
export function cleanData(raw: Record<string, unknown>[]): { rows: RawRow[]; report: CleaningReport } {
  const schemaIssues: string[] = [];
  const rowsIn = raw.length;

  if (raw.length > 0) {
    const cols = Object.keys(raw[0]).map((c) => c.toLowerCase());
    for (const req of REQUIRED_COLUMNS) {
      if (!cols.includes(req)) schemaIssues.push(`Missing expected column "${req}" — defaulted to 0/blank`);
    }
  }

  let nullsHandled = 0;
  const normalized: RawRow[] = raw.map((r) => {
    const get = (key: string) => {
      const foundKey = Object.keys(r).find((k) => k.toLowerCase() === key);
      return foundKey ? r[foundKey] : undefined;
    };
    const num = (v: unknown) => {
      if (v === null || v === undefined || v === "") {
        nullsHandled++;
        return 0;
      }
      const n = Number(v);
      if (isNaN(n)) {
        nullsHandled++;
        return 0;
      }
      return n;
    };
    const dateRaw = get("date");
    const date = dateRaw ? String(dateRaw).slice(0, 10) : "";
    if (!dateRaw) nullsHandled++;
    return {
      date,
      region: String(get("region") || "Unspecified"),
      category: String(get("category") || "Unspecified"),
      revenue: num(get("revenue")),
      budget: num(get("budget")),
      expenses: num(get("expenses")),
      marketing: num(get("marketing")),
    };
  }).filter((r) => r.date);

  // Deduplicate on date+region+category
  const seen = new Set<string>();
  const deduped: RawRow[] = [];
  let duplicatesRemoved = 0;
  for (const row of normalized) {
    const key = `${row.date}|${row.region}|${row.category}`;
    if (seen.has(key)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(key);
    deduped.push(row);
  }

  return {
    rows: deduped,
    report: {
      rowsIn,
      rowsOut: deduped.length,
      duplicatesRemoved,
      nullsHandled,
      schemaIssues,
    },
  };
}

// ---------- 2. Monthly aggregation ----------
export function monthlyAggregate(rows: RawRow[]): MonthlyPoint[] {
  const map = new Map<string, MonthlyPoint>();
  for (const r of rows) {
    const month = r.date.slice(0, 7);
    if (!map.has(month)) {
      map.set(month, { month, label: month, revenue: 0, budget: 0, expenses: 0, marketing: 0, profit: 0, margin: 0 });
    }
    const m = map.get(month)!;
    m.revenue += r.revenue;
    m.budget += r.budget;
    m.expenses += r.expenses;
    m.marketing += r.marketing;
  }
  const sorted = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  for (const m of sorted) {
    m.profit = m.revenue - m.expenses;
    m.margin = m.revenue ? (m.profit / m.revenue) * 100 : 0;
    const d = new Date(m.month + "-01T00:00:00");
    m.label = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
  }
  return sorted;
}

// ---------- 3. Anomaly detection ----------
function mean(vals: number[]) {
  return vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
}
function stddev(vals: number[], m: number) {
  const variance = vals.reduce((s, v) => s + (v - m) ** 2, 0) / (vals.length || 1);
  return Math.sqrt(variance);
}

/** Z-score anomaly detection on a metric within each group (e.g. region) across months. */
export function detectZScoreAnomalies(rows: RawRow[], metric: "revenue" | "marketing", threshold = 2): Anomaly[] {
  const groups = new Map<string, Map<string, RawRow[]>>(); // region -> month -> rows
  for (const r of rows) {
    const month = r.date.slice(0, 7);
    if (!groups.has(r.region)) groups.set(r.region, new Map());
    const g = groups.get(r.region)!;
    if (!g.has(month)) g.set(month, []);
    g.get(month)!.push(r);
  }

  const anomalies: Anomaly[] = [];
  for (const [region, monthMap] of groups) {
    const months = Array.from(monthMap.keys()).sort();
    const values = months.map((m) => monthMap.get(m)!.reduce((s, r) => s + r[metric], 0));
    const mu = mean(values);
    const sigma = stddev(values, mu);
    if (sigma === 0) continue;
    values.forEach((v, i) => {
      const z = (v - mu) / sigma;
      if (Math.abs(z) >= threshold) {
        anomalies.push({
          id: `z-${region}-${metric}-${months[i]}`,
          method: "z-score",
          metric,
          group: region,
          period: months[i],
          value: v,
          baseline: mu,
          score: z,
          threshold,
          severity: Math.abs(z) >= 3 ? "high" : "medium",
          sourceRows: monthMap.get(months[i])!,
        });
      }
    });
  }
  return anomalies.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
}

/** IQR anomaly detection on monthly margin % across the whole portfolio. */
export function detectIQRAnomalies(monthly: MonthlyPoint[], rows: RawRow[]): Anomaly[] {
  const values = monthly.map((m) => m.margin).sort((a, b) => a - b);
  const q = (p: number) => {
    const idx = (values.length - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return values[lo] + (values[hi] - values[lo]) * (idx - lo);
  };
  const q1 = q(0.25), q3 = q(0.75);
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  const anomalies: Anomaly[] = [];
  for (const m of monthly) {
    if (m.margin < lowerBound || m.margin > upperBound) {
      const dist = m.margin < lowerBound ? lowerBound - m.margin : m.margin - upperBound;
      anomalies.push({
        id: `iqr-margin-${m.month}`,
        method: "iqr",
        metric: "margin",
        group: "Portfolio",
        period: m.month,
        value: m.margin,
        baseline: (q1 + q3) / 2,
        score: dist,
        threshold: 1.5,
        severity: dist > iqr ? "high" : "medium",
        sourceRows: rows.filter((r) => r.date.slice(0, 7) === m.month),
      });
    }
  }
  return anomalies;
}

// ---------- 4. Top / bottom performers ----------
export function rankPerformers(rows: RawRow[], groupBy: "region" | "category"): { top: PerformerRow[]; bottom: PerformerRow[] } {
  const map = new Map<string, { revenue: number; budget: number }>();
  for (const r of rows) {
    if (!map.has(r[groupBy])) map.set(r[groupBy], { revenue: 0, budget: 0 });
    const g = map.get(r[groupBy])!;
    g.revenue += r.revenue;
    g.budget += r.budget;
  }
  const list: PerformerRow[] = Array.from(map.entries()).map(([group, v]) => ({
    group,
    revenue: v.revenue,
    budget: v.budget,
    variancePct: v.budget ? ((v.revenue - v.budget) / v.budget) * 100 : 0,
  }));
  const sorted = [...list].sort((a, b) => b.variancePct - a.variancePct);
  return { top: sorted.slice(0, 3), bottom: sorted.slice(-3).reverse() };
}

// ---------- 5. KPI health (traffic lights) ----------
export function computeHealth(totals: AnalysisResult["totals"], monthly: MonthlyPoint[]): HealthStatus {
  const revStatus = totals.variancePct >= -3 ? "green" : totals.variancePct >= -10 ? "yellow" : "red";
  const marginStatus = totals.avgMargin >= 15 ? "green" : totals.avgMargin >= 5 ? "yellow" : "red";
  const growthStatus = totals.growthPct >= 5 ? "green" : totals.growthPct >= 0 ? "yellow" : "red";
  const firstMkt = monthly[0]?.marketing || 0.0001;
  const lastMkt = monthly[monthly.length - 1]?.marketing || 0;
  const mktSpike = ((lastMkt - firstMkt) / firstMkt) * 100;
  const mktStatus = mktSpike <= 30 ? "green" : mktSpike <= 60 ? "yellow" : "red";
  return { revStatus, marginStatus, growthStatus, mktStatus };
}

// ---------- 6. Forecast (simple linear regression on monthly revenue) ----------
export function computeForecast(monthly: MonthlyPoint[], horizon: number): ForecastPoint[] {
  const n = monthly.length;
  if (n < 2) return [];
  const xs = monthly.map((_, i) => i);
  const ys = monthly.map((m) => m.revenue);
  const xMean = mean(xs);
  const yMean = mean(ys);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - xMean) * (ys[i] - yMean); den += (xs[i] - xMean) ** 2; }
  const slope = den ? num / den : 0;
  const intercept = yMean - slope * xMean;

  const combined: ForecastPoint[] = monthly.map((m) => ({ month: m.label, actual: m.revenue, projected: null }));
  for (let i = 1; i <= horizon; i++) {
    const idx = n - 1 + i;
    const val = Math.max(0, intercept + slope * idx);
    combined.push({ month: `+${i}mo`, actual: null, projected: val });
  }
  combined[n - 1].projected = combined[n - 1].actual;
  return combined;
}

// ---------- 7. Full pipeline ----------
export function runAnalysis(raw: Record<string, unknown>[]): { result: AnalysisResult; cleanRows: RawRow[] } {
  const { rows, report } = cleanData(raw);
  const monthly = monthlyAggregate(rows);
  const zAnomalies = detectZScoreAnomalies(rows, "revenue", 2);
  const mktAnomalies = detectZScoreAnomalies(rows, "marketing", 2);
  const iqrAnomalies = detectIQRAnomalies(monthly, rows);
  const anomalies = [...zAnomalies, ...mktAnomalies, ...iqrAnomalies].sort((a, b) => Math.abs(b.score) - Math.abs(a.score));

  const regionRank = rankPerformers(rows, "region");

  const totalRevenue = monthly.reduce((s, m) => s + m.revenue, 0);
  const totalBudget = monthly.reduce((s, m) => s + m.budget, 0);
  const totalExpenses = monthly.reduce((s, m) => s + m.expenses, 0);
  const totalProfit = totalRevenue - totalExpenses;
  const avgMargin = totalRevenue ? (totalProfit / totalRevenue) * 100 : 0;
  const first = monthly[0]?.revenue || 0;
  const last = monthly[monthly.length - 1]?.revenue || 0;
  const growthPct = first ? ((last - first) / first) * 100 : 0;
  const variancePct = totalBudget ? ((totalRevenue - totalBudget) / totalBudget) * 100 : 0;
  const totalMarketing = monthly.reduce((s, m) => s + m.marketing, 0);

  const totals = { totalRevenue, totalBudget, totalExpenses, totalProfit, totalMarketing, avgMargin, growthPct, variancePct };
  const health = computeHealth(totals, monthly);

  return {
    result: {
      cleaning: report,
      monthly,
      anomalies,
      topPerformers: regionRank.top,
      bottomPerformers: regionRank.bottom,
      health,
      totals,
    },
    cleanRows: rows,
  };
}
