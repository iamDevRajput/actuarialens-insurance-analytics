import React, { useRef, useState } from "react";
import { CheckCircle2, Database, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import { portfolioApi } from "../api/client";
import type { DataQualityResponse } from "../types/portfolio";
import { formatNumber } from "../utils/format";
import { ErrorState } from "./ui/States";

interface DataPipelinePageProps {
  audit: DataQualityResponse;
  onDatasetUpdated: (next: DataQualityResponse) => void;
}

const STATUS_BADGE = {
  passed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  remediated: "bg-blue-50 text-blue-800 border-blue-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
};

export const DataPipelinePage: React.FC<DataPipelinePageProps> = ({ audit, onDatasetUpdated }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await portfolioApi.uploadCsv(file);
      onDatasetUpdated(updated);
      setNotice(`Ingested "${file.name}" through raw → staging → analytics DuckDB pipeline.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ingest CSV file");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await portfolioApi.resetBenchmark();
      onDatasetUpdated(updated);
      setNotice("Restored deterministic 2022–2024 benchmark portfolio.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset benchmark dataset");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pipeline Overview & CSV Upload */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Database className="h-4 w-4 text-blue-700" />
              DuckDB SQL Pipeline & Data Quality Reconciliation
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Active Source: <span className="font-mono font-semibold text-slate-800">{audit.dataset_source}</span> · Executes raw ingestion, quality audit, NA standardization, deduplication, and analytical views.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleUpload}
              className="hidden"
              id="csv-upload-input"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {busy ? "Processing..." : "Upload Portfolio CSV"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Benchmark
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </div>
        )}
        {error && (
          <div className="mt-4">
            <ErrorState title="CSV Ingestion Error" message={error} />
          </div>
        )}
      </div>

      {/* Reconciliation Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Raw Layer Rows</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatNumber(audit.raw_rows)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Staging Clean Rows</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatNumber(audit.staging_rows)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Duplicates / Invalid Filtered</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatNumber(audit.rows_filtered_or_deduped)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Distinct Insured Entities</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatNumber(audit.staging_distinct_insureds)}
          </div>
        </div>
      </div>

      {/* Audit Checks Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-900">Automated SQL Data Quality Checks</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Audit Check</th>
                <th className="px-3 py-3 font-medium">Pipeline Layer</th>
                <th className="px-3 py-3 text-right font-medium">Issues Found</th>
                <th className="px-3 py-3 font-medium">Automated Remediation</th>
                <th className="px-5 py-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audit.checks.map((chk) => (
                <tr key={chk.check_name} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 font-semibold text-slate-800">{chk.check_name}</td>
                  <td className="px-3 py-3 font-mono text-slate-500">{chk.layer}</td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatNumber(chk.issues_detected)}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{chk.resolution}</td>
                  <td className="px-5 py-3 text-right">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[chk.status]}`}
                    >
                      {chk.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
