export interface RawRow {
  date: string; // ISO yyyy-mm-dd
  region: string;
  category: string;
  revenue: number;
  budget: number;
  expenses: number;
  marketing: number;
}

export interface CleaningReport {
  rowsIn: number;
  rowsOut: number;
  duplicatesRemoved: number;
  nullsHandled: number;
  schemaIssues: string[];
}

export interface MonthlyPoint {
  month: string; // "2026-01"
  label: string; // "Jan"
  revenue: number;
  budget: number;
  expenses: number;
  marketing: number;
  profit: number;
  margin: number;
}

export interface Anomaly {
  id: string;
  method: "z-score" | "iqr";
  metric: string;
  group: string;
  period: string;
  value: number;
  baseline: number;
  score: number;
  threshold: number;
  severity: "high" | "medium";
  sourceRows: RawRow[];
}

export interface PerformerRow {
  group: string;
  revenue: number;
  budget: number;
  variancePct: number;
}

export type HealthLevel = "green" | "yellow" | "red";

export interface HealthStatus {
  revStatus: HealthLevel;
  marginStatus: HealthLevel;
  growthStatus: HealthLevel;
  mktStatus: HealthLevel;
}

export interface ForecastPoint {
  month: string;
  actual: number | null;
  projected: number | null;
}

export interface AnalysisResult {
  cleaning: CleaningReport;
  monthly: MonthlyPoint[];
  anomalies: Anomaly[];
  topPerformers: PerformerRow[];
  bottomPerformers: PerformerRow[];
  health: HealthStatus;
  totals: {
    totalRevenue: number;
    totalBudget: number;
    totalExpenses: number;
    totalProfit: number;
    totalMarketing: number;
    avgMargin: number;
    growthPct: number;
    variancePct: number;
  };
}

export interface AIInsights {
  executive_summary: string;
  variance_analysis: string[];
  root_causes: string[];
  recommendations: string[];
}
