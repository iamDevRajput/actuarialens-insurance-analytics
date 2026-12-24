import React from "react";
import {
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { RiskMatrixResponse } from "../types/portfolio";
import { formatCurrency, formatFrequency, formatNumber, formatPct, lossRatioTone } from "../utils/format";
import { CredibilityBadge } from "./ui/Badges";

interface RiskAnalysisPageProps {
  data: RiskMatrixResponse;
  selectedPolicyType: string;
  onSelectPolicyType: (pt: string) => void;
}

const AGE_BANDS = ["0-2 years", "3-5 years", "6-10 years", "11-15 years", "16+ years"];

function heatmapBg(lr: number): string {
  if (lr >= 115) return "bg-rose-600 text-white border-rose-700";
  if (lr >= 95) return "bg-rose-100 text-rose-900 border-rose-200";
  if (lr >= 78) return "bg-orange-100 text-orange-900 border-orange-200";
  if (lr >= 68) return "bg-amber-50 text-amber-900 border-amber-200";
  return "bg-emerald-50 text-emerald-900 border-emerald-200";
}

export const RiskAnalysisPage: React.FC<RiskAnalysisPageProps> = ({
  data,
  selectedPolicyType,
  onSelectPolicyType,
}) => {
  const { policy_type_scatter, vehicle_business_heatmap, driver_age_breakdown, year } = data;

  const cellLookup = new Map(
    vehicle_business_heatmap.map((cell) => [`${cell.vehicle_age_band}__${cell.business_type}`, cell])
  );

  return (
    <div className="space-y-6">
      {/* Frequency vs Severity Scatter */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Frequency vs. Severity Risk Quadrant ({year})
              </h2>
              <p className="text-xs text-slate-500">
                Decomposes loss ratio into claim frequency (x) and average claim cost (y); bubble size reflects exposure share
              </p>
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 24, bottom: 16, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="claim_frequency"
                  name="Claim Frequency"
                  tickFormatter={(v) => v.toFixed(2)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  label={{ value: "Claim Frequency (claims / exposure)", position: "insideBottom", offset: -8, fontSize: 11, fill: "#64748B" }}
                />
                <YAxis
                  type="number"
                  dataKey="claim_severity"
                  name="Claim Severity"
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => `£${Math.round(v)}`}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                />
                <ZAxis type="number" dataKey="exposure_share_pct" range={[180, 1200]} name="Exposure Share" />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                        <div className="font-semibold text-slate-900">{pt.policy_type}</div>
                        <div className="mt-1.5 space-y-1 font-mono tabular-nums text-slate-600">
                          <div>Loss Ratio: <span className={lossRatioTone(pt.loss_ratio_pct)}>{formatPct(pt.loss_ratio_pct)}</span></div>
                          <div>Frequency: {formatFrequency(pt.claim_frequency)}</div>
                          <div>Severity: {formatCurrency(pt.claim_severity)}</div>
                          <div>Exposure Share: {formatPct(pt.exposure_share_pct, 1)}</div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter data={policy_type_scatter} isAnimationActive={false}>
                  {policy_type_scatter.map((entry) => (
                    <Cell
                      key={entry.policy_type}
                      fill={
                        entry.loss_ratio_pct >= 100
                          ? "#E11D48"
                          : entry.loss_ratio_pct >= 78
                            ? "#F97316"
                            : "#1D4ED8"
                      }
                      fillOpacity={0.85}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">
            {policy_type_scatter.map((pt) => (
              <span key={pt.policy_type} className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2 py-1 border border-slate-200">
                <span className="font-semibold text-slate-800">{pt.policy_type}</span>
                <span className="font-mono">{formatFrequency(pt.claim_frequency)} freq · {formatCurrency(pt.claim_severity)} sev</span>
              </span>
            ))}
          </div>
        </div>

        {/* Driver Age Risk Breakdown */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Driver Age Band Analysis ({year})</h2>
              <p className="text-xs text-slate-500">Filter by policy type to isolate frequency drivers</p>
            </div>
            <select
              aria-label="Filter risk matrix by policy type"
              value={selectedPolicyType}
              onChange={(e) => onSelectPolicyType(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Policy Types</option>
              {policy_type_scatter.map((pt) => (
                <option key={pt.policy_type} value={pt.policy_type}>
                  {pt.policy_type}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-2 font-medium">Age Band</th>
                  <th className="py-2 px-2 text-right font-medium">Policies</th>
                  <th className="py-2 px-2 text-right font-medium">Freq</th>
                  <th className="py-2 px-2 text-right font-medium">Loss Ratio</th>
                  <th className="py-2 pl-2 text-right font-medium">Credibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {driver_age_breakdown.map((row) => (
                  <tr key={row.driver_age_band} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-2 font-semibold text-slate-800">{row.driver_age_band}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums">
                      {formatNumber(row.policy_records)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">
                      {formatFrequency(row.claim_frequency)}
                    </td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums ${lossRatioTone(row.loss_ratio_pct)}`}>
                      {formatPct(row.loss_ratio_pct)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <CredibilityBadge tier={row.credibility_tier} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Vehicle Age x Business Type Heatmap */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Vehicle Age × Business Type Risk Heatmap ({year} · {selectedPolicyType === "ALL" ? "All Policies" : selectedPolicyType})
            </h2>
            <p className="text-xs text-slate-500">
              Compares loss ratio, claim frequency, and sample volume across Portfolio (P) and New Business (NB)
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-separate border-spacing-2 text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-1 text-left font-medium">Vehicle Age Band</th>
                <th className="py-1 text-center font-medium">Portfolio / Renewal (P)</th>
                <th className="py-1 text-center font-medium">New Business (NB)</th>
              </tr>
            </thead>
            <tbody>
              {AGE_BANDS.map((band) => {
                const pCell = cellLookup.get(`${band}__P`);
                const nbCell = cellLookup.get(`${band}__NB`);
                return (
                  <tr key={band}>
                    <td className="w-40 py-2 font-semibold text-slate-800">{band}</td>
                    {[pCell, nbCell].map((cell, idx) => (
                      <td key={idx} className="w-1/2">
                        {cell ? (
                          <div className={`rounded-lg border p-3 ${heatmapBg(cell.loss_ratio_pct)}`}>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-base font-bold tabular-nums">
                                {formatPct(cell.loss_ratio_pct)}
                              </span>
                              <span className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-800">
                                {cell.credibility_tier.replace(" Credibility", "")}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between text-[11px] opacity-90 font-mono tabular-nums">
                              <span>{formatNumber(cell.policy_records)} policies</span>
                              <span>Freq {formatFrequency(cell.claim_frequency)} · Sev {formatCurrency(cell.claim_severity)}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-slate-400">
                            No exposure
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
