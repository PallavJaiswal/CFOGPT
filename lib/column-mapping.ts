export type FieldKey = "date" | "region" | "category" | "revenue" | "budget" | "expenses" | "marketing";

export const TARGET_FIELDS: { key: FieldKey; label: string; required: boolean }[] = [
  { key: "date", label: "Date", required: true },
  { key: "region", label: "Region", required: true },
  { key: "category", label: "Category", required: true },
  { key: "revenue", label: "Revenue", required: true },
  { key: "budget", label: "Budget", required: true },
  { key: "expenses", label: "Expenses", required: true },
  { key: "marketing", label: "Marketing", required: false },
];

const SYNONYMS: Record<FieldKey, string[]> = {
  date: ["date", "month", "period", "day", "transactiondate", "reportdate", "reportingdate", "monthyear", "week", "invoicedate", "fiscalmonth"],
  region: ["region", "state", "territory", "geo", "geography", "market", "location", "area", "zone", "country"],
  category: ["category", "segment", "product", "productcategory", "businessline", "division", "line", "productline", "department"],
  revenue: ["revenue", "sales", "income", "actualrevenue", "actualsales", "turnover", "grossrevenue", "netrevenue", "totalrevenue"],
  budget: ["budget", "plan", "target", "forecast", "budgeted", "plannedrevenue", "budgetedrevenue", "planrevenue"],
  expenses: ["expenses", "expense", "cost", "costs", "spend", "opex", "totalexpenses", "totalcost", "totalcosts"],
  marketing: ["marketing", "marketingspend", "adspend", "advertising", "promo", "promotion", "marketingexpense", "marketingcost"],
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Best-effort header -> canonical field mapping. Exact synonym matches win first,
 *  then a substring fallback (longest synonym first) for headers like "Total Revenue ($M)". */
export function autoMapColumns(headers: string[]): Record<FieldKey, string | null> {
  const pool = headers.map((h) => ({ raw: h, norm: normalize(h) }));
  const used = new Set<string>();
  const mapping = {} as Record<FieldKey, string | null>;

  for (const field of TARGET_FIELDS) {
    const hit = pool.find((h) => !used.has(h.raw) && SYNONYMS[field.key].includes(h.norm));
    mapping[field.key] = hit ? hit.raw : null;
    if (hit) used.add(hit.raw);
  }

  for (const field of TARGET_FIELDS) {
    if (mapping[field.key]) continue;
    const sortedSynonyms = [...SYNONYMS[field.key]].sort((a, b) => b.length - a.length);
    for (const syn of sortedSynonyms) {
      const hit = pool.find((h) => !used.has(h.raw) && h.norm.includes(syn));
      if (hit) {
        mapping[field.key] = hit.raw;
        used.add(hit.raw);
        break;
      }
    }
  }

  return mapping;
}

export function applyMapping(rows: Record<string, unknown>[], mapping: Record<FieldKey, string | null>): Record<string, unknown>[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const field of TARGET_FIELDS) {
      const src = mapping[field.key];
      out[field.key] = src ? row[src] : undefined;
    }
    return out;
  });
}
