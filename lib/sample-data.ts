import { RawRow } from "./types";

const REGIONS = ["Northeast", "Southeast", "Midwest", "West"];
const CATEGORIES = ["Enterprise Wireless", "Consumer Postpaid", "Consumer Prepaid"];

// Simple seeded PRNG so the demo dataset is identical on every run
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSampleData(): RawRow[] {
  const rand = mulberry32(42);
  const rows: RawRow[] = [];
  const months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];

  const baseRevenue: Record<string, number> = { Northeast: 2.4, Southeast: 2.1, Midwest: 1.7, West: 2.6 };
  const catShare: Record<string, number> = { "Enterprise Wireless": 0.45, "Consumer Postpaid": 0.4, "Consumer Prepaid": 0.15 };

  months.forEach((month, mi) => {
    REGIONS.forEach((region) => {
      CATEGORIES.forEach((category) => {
        const growth = 1 + mi * 0.018; // steady portfolio growth
        let revenue = baseRevenue[region] * catShare[category] * growth * (0.94 + rand() * 0.12);
        const budget = baseRevenue[region] * catShare[category] * (1 + mi * 0.02);
        let expenses = revenue * (0.68 + rand() * 0.08);
        let marketing = revenue * (0.09 + rand() * 0.03);

        // --- Injected anomalies (so the detector has something real to find) ---
        if (month === "2026-04" && region === "Northeast" && category === "Consumer Postpaid") {
          revenue *= 0.55; // demand shock
        }
        if (month === "2026-08" && region === "West" && category === "Enterprise Wireless") {
          marketing *= 2.4; // marketing spend spike
        }
        if (month === "2026-10" && region === "Midwest") {
          expenses *= 1.35; // cost overrun
        }
        if (month === "2026-06" && region === "Southeast" && category === "Consumer Prepaid") {
          revenue *= 1.5; // one-off promo surge
        }

        rows.push({
          date: `${month}-01`,
          region,
          category,
          revenue: Number(revenue.toFixed(3)),
          budget: Number(budget.toFixed(3)),
          expenses: Number(expenses.toFixed(3)),
          marketing: Number(marketing.toFixed(3)),
        });
      });
    });
  });

  return rows;
}

export const SAMPLE_CSV_HEADER = "date,region,category,revenue,budget,expenses,marketing";
