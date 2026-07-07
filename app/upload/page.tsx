"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import Link from "next/link";
import { UploadCloud, Database, ArrowRight, ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";
import { runAnalysis } from "@/lib/stats";
import { generateSampleData, SAMPLE_CSV_HEADER } from "@/lib/sample-data";
import { RawRow } from "@/lib/types";
import { ThemeToggle } from "@/components/theme";
import { TARGET_FIELDS, FieldKey, autoMapColumns, applyMapping } from "@/lib/column-mapping";

type Step = "upload" | "mapping";

export default function UploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingRows, setPendingRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, string | null>>({} as Record<FieldKey, string | null>);
  const [fileLabel, setFileLabel] = useState("");

  function runAndGo(raw: Record<string, unknown>[], sourceLabel: string, cleanRowsOverride?: RawRow[]) {
    setBusy(true);
    setError("");
    try {
      const { result, cleanRows } = runAnalysis(raw);
      if (result.monthly.length === 0) {
        setError("Couldn't find usable rows. Check your date, region, category, revenue, budget, and expenses columns are mapped correctly.");
        setBusy(false);
        return;
      }
      sessionStorage.setItem("cfogpt-result", JSON.stringify(result));
      sessionStorage.setItem("cfogpt-rows", JSON.stringify(cleanRowsOverride ?? cleanRows));
      sessionStorage.setItem("cfogpt-source", sourceLabel);
      router.push("/report");
    } catch {
      setError("Something went wrong parsing that file.");
      setBusy(false);
    }
  }

  function onParsed(rows: Record<string, unknown>[], label: string) {
    const cleanRows = rows.filter((r) => Object.values(r).some((v) => v !== "" && v !== null && v !== undefined));
    if (cleanRows.length === 0) {
      setError("That file doesn't have any rows in it.");
      return;
    }
    const cols = Object.keys(cleanRows[0]);
    setPendingRows(cleanRows);
    setHeaders(cols);
    setMapping(autoMapColumns(cols));
    setFileLabel(label);
    setError("");
    setStep("mapping");
  }

  function parseFile(file: File) {
    const name = file.name.toLowerCase();

    if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        delimiter: name.endsWith(".tsv") ? "\t" : "",
        complete: (res) => onParsed(res.data as Record<string, unknown>[], file.name),
        error: () => setError("Couldn't parse that file."),
      });
      return;
    }

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const wb = XLSX.read(e.target?.result as ArrayBuffer, { type: "array" });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
          onParsed(rows as Record<string, unknown>[], file.name);
        } catch {
          setError("Couldn't parse that Excel file.");
        }
      };
      reader.onerror = () => setError("Couldn't read that file.");
      reader.readAsArrayBuffer(file);
      return;
    }

    setError("Please provide a .csv, .tsv, or Excel (.xlsx/.xls) file.");
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) parseFile(file);
  }

  function useSample() {
    const rows = generateSampleData();
    runAndGo(rows as unknown as Record<string, unknown>[], "Sample Dataset — Regional Wireless FP&A (FY26)");
  }

  function backToUpload() {
    setStep("upload");
    setPendingRows([]);
    setHeaders([]);
    setMapping({} as Record<FieldKey, string | null>);
    setError("");
  }

  function confirmMapping() {
    const remapped = applyMapping(pendingRows, mapping);
    runAndGo(remapped, fileLabel);
  }

  if (step === "mapping") {
    return (
      <MappingScreen
        headers={headers}
        mapping={mapping}
        setMapping={setMapping}
        rows={pendingRows}
        fileLabel={fileLabel}
        busy={busy}
        error={error}
        onBack={backToUpload}
        onConfirm={confirmMapping}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col" style={{ background: "var(--bg)" }}>
      <div className="flex justify-between items-center px-6 py-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
          <ArrowLeft size={13} /> Back
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-6 pb-16">
        <div className="max-w-xl w-full">
          <h1 className="font-display text-3xl font-semibold" style={{ color: "var(--ink)" }}>Bring your own numbers</h1>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>
            Expected fields: <code className="font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--surface-2)" }}>{SAMPLE_CSV_HEADER}</code> — column names don&apos;t need to match exactly, you&apos;ll get a chance to map them next.
          </p>

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className="mt-8 border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all"
            style={{
              borderColor: dragging ? "var(--accent)" : "var(--line)",
              background: dragging ? "var(--accent-soft)" : "var(--surface)",
            }}
          >
            <UploadCloud size={26} color={dragging ? "var(--accent)" : "var(--muted)"} className="mx-auto" />
            <div className="mt-3 text-sm font-medium" style={{ color: "var(--ink)" }}>Drop a file here, or click to browse</div>
            <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>CSV, TSV, or Excel (.xlsx/.xls) — parsed locally in your browser</div>
          </div>
          <input ref={fileInputRef} type="file" accept=".csv,.tsv,.txt,.xlsx,.xls" className="hidden" onChange={handleFile} />

          <div className="flex items-center gap-3 my-6">
            <div className="h-px flex-1" style={{ background: "var(--line)" }} />
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>or</span>
            <div className="h-px flex-1" style={{ background: "var(--line)" }} />
          </div>

          <button
            onClick={useSample}
            disabled={busy}
            className="w-full flex items-center justify-between px-5 py-4 rounded-2xl border text-left transition-colors"
            style={{ borderColor: "var(--line)", background: "var(--surface)" }}
          >
            <span className="flex items-center gap-3">
              <span className="inline-flex p-2 rounded-lg" style={{ background: "var(--accent-soft)" }}>
                <Database size={16} color="var(--accent)" />
              </span>
              <span>
                <div className="text-sm font-medium" style={{ color: "var(--ink)" }}>Use the built-in sample</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>288 rows · 4 regions × 3 categories × 12 months, with injected anomalies</div>
              </span>
            </span>
            <ArrowRight size={16} color="var(--muted)" />
          </button>

          {busy && <div className="text-sm mt-6 font-mono" style={{ color: "var(--ink-soft)" }}>Cleaning data and running anomaly detection…</div>}
          {error && <div className="text-sm mt-6" style={{ color: "var(--bad)" }}>{error}</div>}
        </div>
      </div>
    </div>
  );
}

function MappingScreen({
  headers, mapping, setMapping, rows, fileLabel, busy, error, onBack, onConfirm,
}: {
  headers: string[];
  mapping: Record<FieldKey, string | null>;
  setMapping: (m: Record<FieldKey, string | null>) => void;
  rows: Record<string, unknown>[];
  fileLabel: string;
  busy: boolean;
  error: string;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const usedHeaders = useMemo(() => new Set(Object.values(mapping).filter(Boolean) as string[]), [mapping]);
  const missingRequired = TARGET_FIELDS.filter((f) => f.required && !mapping[f.key]);

  function sample(header: string | null): string {
    if (!header) return "";
    for (const row of rows) {
      const v = row[header];
      if (v !== "" && v !== null && v !== undefined) return String(v);
    }
    return "";
  }

  function setField(key: FieldKey, header: string) {
    setMapping({ ...mapping, [key]: header || null });
  }

  return (
    <div className="flex-1 flex flex-col" style={{ background: "var(--bg)" }}>
      <div className="flex justify-between items-center px-6 py-4">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-mono cursor-pointer" style={{ color: "var(--muted)", background: "none", border: "none" }}>
          <ArrowLeft size={13} /> Choose a different file
        </button>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-6 pb-16">
        <div className="max-w-2xl w-full">
          <h1 className="font-display text-3xl font-semibold" style={{ color: "var(--ink)" }}>Map your columns</h1>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--ink-soft)" }}>
            Matched what we could from <span style={{ color: "var(--ink)" }}>{fileLabel}</span> by column name. Anything flagged below needs a manual pick.
          </p>

          <div className="mt-6 rounded-2xl border overflow-hidden" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            {TARGET_FIELDS.map((field, i) => {
              const mapped = mapping[field.key];
              const ok = Boolean(mapped);
              const preview = sample(mapped);
              return (
                <div
                  key={field.key}
                  className="flex items-center gap-4 px-5 py-4"
                  style={{ borderTop: i === 0 ? "none" : "1px solid var(--line)" }}
                >
                  <div className="w-28 shrink-0">
                    <div className="text-sm font-medium" style={{ color: "var(--ink)" }}>{field.label}</div>
                    <div className="text-[11px] font-mono mt-0.5" style={{ color: field.required ? "var(--muted)" : "var(--muted)" }}>
                      {field.required ? "required" : "optional"}
                    </div>
                  </div>

                  <select
                    value={mapped ?? ""}
                    onChange={(e) => setField(field.key, e.target.value)}
                    className="flex-1 text-sm rounded-lg px-3 py-2 border"
                    style={{ borderColor: "var(--line)", background: "var(--bg)", color: "var(--ink)" }}
                  >
                    <option value="">— Not mapped —</option>
                    {headers.map((h) => (
                      <option key={h} value={h} disabled={usedHeaders.has(h) && mapping[field.key] !== h}>
                        {h}
                      </option>
                    ))}
                  </select>

                  <div className="w-32 shrink-0 text-right">
                    {ok ? (
                      <div className="flex items-center justify-end gap-1.5 text-xs" style={{ color: "var(--good)" }}>
                        <CheckCircle2 size={13} />
                        <span className="truncate max-w-20" title={preview}>{preview || "mapped"}</span>
                      </div>
                    ) : field.required ? (
                      <div className="flex items-center justify-end gap-1.5 text-xs" style={{ color: "var(--bad)" }}>
                        <AlertTriangle size={13} /> Needs review
                      </div>
                    ) : (
                      <div className="text-xs" style={{ color: "var(--muted)" }}>skipped</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center gap-4">
            <button
              onClick={onConfirm}
              disabled={busy || missingRequired.length > 0}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {busy ? "Analyzing…" : "Analyze data"} <ArrowRight size={15} />
            </button>
            {missingRequired.length > 0 && (
              <span className="text-xs" style={{ color: "var(--bad)" }}>
                Map {missingRequired.map((f) => f.label).join(", ")} to continue
              </span>
            )}
          </div>

          {error && <div className="text-sm mt-4" style={{ color: "var(--bad)" }}>{error}</div>}
        </div>
      </div>
    </div>
  );
}
