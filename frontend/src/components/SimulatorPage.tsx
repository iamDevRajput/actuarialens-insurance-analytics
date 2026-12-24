import React, { useEffect, useState } from "react";
import { Play, RotateCcw, Sliders } from "lucide-react";
import { portfolioApi } from "../api/client";
import type { PolicyLeverInput, SimulationResponse } from "../types/portfolio";
import { formatCurrency, formatPct, lossRatioTone } from "../utils/format";
import { ActionBadge } from "./ui/Badges";
import { ErrorState, LoadingSkeleton } from "./ui/States";

interface SimulatorPageProps {
  baseYear: number;
  policyTypes: string[];
}

const PRESET_RECOMMENDED: Record<string, Partial<PolicyLeverInput>> = {
  COMP_N: { rate_change_pct: 22, frequency_change_pct: -12, exposure_growth_pct: -10 },
  COMP_E: { rate_change_pct: 8, frequency_change_pct: -4, exposure_growth_pct: 0 },
  TPG: { rate_change_pct: 6, severity_change_pct: -3, exposure_growth_pct: 0 },
  CC: { rate_change_pct: 2, exposure_growth_pct: 5 },
  TP: { rate_change_pct: 0, exposure_growth_pct: 10 },
};

export const SimulatorPage: React.FC<SimulatorPageProps> = ({ baseYear, policyTypes }) => {
  const [expenseRatio, setExpenseRatio] = useState(24);
  const [levers, setLevers] = useState<PolicyLeverInput[]>(() =>
    policyTypes.map((pt) => ({
      policy_type: pt,
      rate_change_pct: PRESET_RECOMMENDED[pt]?.rate_change_pct ?? 0,
      frequency_change_pct: PRESET_RECOMMENDED[pt]?.frequency_change_pct ?? 0,
      severity_change_pct: PRESET_RECOMMENDED[pt]?.severity_change_pct ?? 0,
      exposure_growth_pct: PRESET_RECOMMENDED[pt]?.exposure_growth_pct ?? 0,
    }))
  );
  const [result, setResult] = useState<SimulationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeSimulation = async (customLevers = levers, customExpense = expenseRatio) => {
    setLoading(true);
    setError(null);
    try {
      const res = await portfolioApi.runSimulation({
        base_year: baseYear,
        expense_ratio_pct: customExpense,
        levers: customLevers,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = policyTypes.map((pt) => ({
      policy_type: pt,
      rate_change_pct: PRESET_RECOMMENDED[pt]?.rate_change_pct ?? 0,
      frequency_change_pct: PRESET_RECOMMENDED[pt]?.frequency_change_pct ?? 0,
      severity_change_pct: PRESET_RECOMMENDED[pt]?.severity_change_pct ?? 0,
      exposure_growth_pct: PRESET_RECOMMENDED[pt]?.exposure_growth_pct ?? 0,
    }));
    setLevers(initial);
    executeSimulation(initial, expenseRatio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseYear, policyTypes.join(",")]);

  const updateLever = (policyType: string, field: keyof PolicyLeverInput, value: number) => {
    setLevers((prev) =>
      prev.map((l) => (l.policy_type === policyType ? { ...l, [field]: value } : l))
    );
  };

  const resetLevers = () => {
    const zeroed = policyTypes.map((pt) => ({
      policy_type: pt,
      rate_change_pct: 0,
      frequency_change_pct: 0,
      severity_change_pct: 0,
      exposure_growth_pct: 0,
    }));
    setLevers(zeroed);
    executeSimulation(zeroed, expenseRatio);
  };

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Sliders className="h-4 w-4 text-blue-700" />
            Underwriting Rate-Adequacy & Claims What-If Simulator ({baseYear} Base)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Model rate adjustments, claims frequency/severity interventions, and exposure mix shifts before deploying pricing changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
            <span className="text-slate-600">Expense Ratio:</span>
            <input
              type="number"
              min={0}
              max={60}
              value={expenseRatio}
              onChange={(e) => setExpenseRatio(Math.min(60, Math.max(0, Number(e.target.value) || 0)))}
              className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-900"
            />
            <span className="text-slate-500">%</span>
          </label>
          <button
            type="button"
            onClick={resetLevers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Zero Levers
          </button>
          <button
            type="button"
            onClick={() => executeSimulation()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {loading ? "Simulating..." : "Run Simulation"}
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={() => executeSimulation()} />}
      {!result && loading && <LoadingSkeleton rows={2} />}

      {result && (
        <>
          {/* Summary Comparison Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Portfolio Loss Ratio</div>
              <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-sm text-slate-400 line-through">{formatPct(result.baseline_loss_ratio_pct)}</span>
                <span className={`text-2xl font-semibold ${lossRatioTone(result.projected_loss_ratio_pct)}`}>
                  {formatPct(result.projected_loss_ratio_pct)}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Combined Ratio (incl. {result.expense_ratio_pct}% exp)</div>
              <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-sm text-slate-400 line-through">{formatPct(result.baseline_combined_ratio_pct)}</span>
                <span
                  className={`text-2xl font-semibold ${
                    result.projected_combined_ratio_pct <= 100 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {formatPct(result.projected_combined_ratio_pct)}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Projected Premium</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(result.projected_total_premium, true)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Baseline: {formatCurrency(result.baseline_total_premium, true)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Net Underwriting Profit Impact</div>
              <div
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  result.net_underwriting_impact >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {result.net_underwriting_impact >= 0 ? "+" : ""}
                {formatCurrency(result.net_underwriting_impact, true)}
              </div>
              <div className="mt-1 text-xs text-slate-500">Annualized underwriting delta</div>
            </div>
          </div>

          {/* Interactive Sliders + Outcome Table */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold text-slate-900">Policy-Type Intervention Levers</h3>
              {levers.map((lever) => (
                <div key={lever.policy_type} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{lever.policy_type}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Rate {lever.rate_change_pct >= 0 ? "+" : ""}{lever.rate_change_pct}% · Freq {lever.frequency_change_pct >= 0 ? "+" : ""}{lever.frequency_change_pct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-[11px] text-slate-600">
                      Rate Change ({lever.rate_change_pct}%)
                      <input
                        type="range"
                        min={-25}
                        max={45}
                        step={1}
                        value={lever.rate_change_pct}
                        onChange={(e) => updateLever(lever.policy_type, "rate_change_pct", Number(e.target.value))}
                        className="mt-1 w-full accent-blue-700"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600">
                      Frequency Impact ({lever.frequency_change_pct}%)
                      <input
                        type="range"
                        min={-30}
                        max={20}
                        step={1}
                        value={lever.frequency_change_pct}
                        onChange={(e) => updateLever(lever.policy_type, "frequency_change_pct", Number(e.target.value))}
                        className="mt-1 w-full accent-blue-700"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600">
                      Severity Impact ({lever.severity_change_pct}%)
                      <input
                        type="range"
                        min={-25}
                        max={20}
                        step={1}
                        value={lever.severity_change_pct}
                        onChange={(e) => updateLever(lever.policy_type, "severity_change_pct", Number(e.target.value))}
                        className="mt-1 w-full accent-slate-700"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600">
                      Exposure Mix ({lever.exposure_growth_pct}%)
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        step={1}
                        value={lever.exposure_growth_pct}
                        onChange={(e) => updateLever(lever.policy_type, "exposure_growth_pct", Number(e.target.value))}
                        className="mt-1 w-full accent-slate-700"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Projected Policy-Type Repricing Impact
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2 pr-2 font-medium">Policy</th>
                      <th className="py-2 px-2 text-right font-medium">Base LR</th>
                      <th className="py-2 px-2 text-right font-medium">Proj LR</th>
                      <th className="py-2 px-2 text-right font-medium">Profit Delta</th>
                      <th className="py-2 pl-2 text-right font-medium">Action Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.policy_outcomes.map((row) => (
                      <tr key={row.policy_type} className="hover:bg-slate-50">
                        <td className="py-3 pr-2 font-semibold text-slate-900">{row.policy_type}</td>
                        <td className={`py-3 px-2 text-right font-mono tabular-nums ${lossRatioTone(row.baseline_loss_ratio_pct)}`}>
                          {formatPct(row.baseline_loss_ratio_pct)}
                        </td>
                        <td className={`py-3 px-2 text-right font-mono tabular-nums ${lossRatioTone(row.projected_loss_ratio_pct)}`}>
                          {formatPct(row.projected_loss_ratio_pct)}
                        </td>
                        <td
                          className={`py-3 px-2 text-right font-mono font-semibold tabular-nums ${
                            row.underwriting_profit_delta >= 0 ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {row.underwriting_profit_delta >= 0 ? "+" : ""}
                          {formatCurrency(row.underwriting_profit_delta)}
                        </td>
                        <td className="py-3 pl-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <ActionBadge action={row.baseline_action} />
                            <span className="text-slate-400">→</span>
                            <ActionBadge action={row.projected_action} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
