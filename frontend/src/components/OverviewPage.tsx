import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, FileText, Percent, ShieldAlert, TrendingUp } from "lucide-react";
import type { OverviewResponse } from "../types/portfolio";
import { formatCurrency, formatFrequency, formatNumber, formatPct, lossRatioTone } from "../utils/format";
import { ActionBadge, CredibilityBadge } from "./ui/Badges";
import { KpiCard } from "./ui/KpiCard";

interface OverviewPageProps {
  data: OverviewResponse;
  selectedYear: number | null;
}

const VEHICLE_AGE_ORDER = ["0-2 years", "3-5 years", "6-10 years", "11-15 years", "16+ years", "Unknown"];

export const OverviewPage: React.FC<OverviewPageProps> = ({ data, selectedYear }) => {
  const { kpis, yearly_trend, policy_type_breakdown, vehicle_age_breakdown, business_type_breakdown } = data;

  const sortedVehicleAges = [...vehicle_age_breakdown].sort(
    (a, b) => VEHICLE_AGE_ORDER.indexOf(a.vehicle_age_band) - VEHICLE_AGE_ORDER.indexOf(b.vehicle_age_band)
  );

  const latestYear = yearly_trend[yearly_trend.length - 1];
  const prevYear = yearly_trend.length >= 2 ? yearly_trend[yearly_trend.length - 2] : undefined;
  const lrDeltaPts =
    latestYear && prevYear ? Number((latestYear.loss_ratio_pct - prevYear.loss_ratio_pct).toFixed(2)) : null;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section aria-label="Headline portfolio metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard
            label="Total Earned Premium"
            value={formatCurrency(kpis.total_premium, true)}
            sublabel={`${formatCurrency(kpis.premium_per_exposure)} / exposure unit`}
            delta={latestYear?.premium_growth_pct != null ? `${latestYear.premium_growth_pct > 0 ? "+" : ""}${latestYear.premium_growth_pct}% YoY` : undefined}
            deltaTone="positive"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <KpiCard
            label="Total Incurred Claims"
            value={formatCurrency(kpis.total_incurred, true)}
            sublabel={`${formatNumber(kpis.total_claims)} reported claims`}
            delta={latestYear?.incurred_growth_pct != null ? `${latestYear.incurred_growth_pct > 0 ? "+" : ""}${latestYear.incurred_growth_pct}% YoY` : undefined}
            deltaTone="negative"
            icon={<ShieldAlert className="h-4 w-4" />}
          />
          <KpiCard
            label="Overall Loss Ratio"
            value={formatPct(kpis.overall_loss_ratio_pct)}
            sublabel="Target underwriting ceiling: 72.0%"
            delta={lrDeltaPts !== null ? `${lrDeltaPts > 0 ? "+" : ""}${lrDeltaPts} pts YoY` : undefined}
            deltaTone={lrDeltaPts !== null && lrDeltaPts > 0 ? "negative" : "positive"}
            icon={<Percent className="h-4 w-4" />}
          />
          <KpiCard
            label="Policy Records"
            value={formatNumber(kpis.total_policy_records)}
            sublabel={`${formatNumber(kpis.total_exposure)} earned exposure years`}
            icon={<FileText className="h-4 w-4" />}
          />
          <KpiCard
            label="Freq × Severity"
            value={`${formatFrequency(kpis.claim_frequency)} · ${formatCurrency(kpis.claim_severity)}`}
            sublabel="Claims/exposure · Avg cost/claim"
            icon={<Activity className="h-4 w-4" />}
          />
        </div>
      </section>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Multi-Year Trend */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Premium, Incurred Claims & Loss Ratio Trajectory
              </h2>
              <p className="text-xs text-slate-500">
                Annual underwriting growth vs. loss ratio pressure (2022–2024)
              </p>
            </div>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              All Portfolio Years
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={yearly_trend} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => `£${(v / 1_000_000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[40, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#E2E8F0",
                    fontSize: "12px",
                    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                  }}
                  formatter={(value: number, name: string) => {
                    if (name === "Loss Ratio (%)") return [`${value.toFixed(2)}%`, name];
                    return [formatCurrency(value), name];
                  }}
                />
                <ReferenceLine yAxisId="right" y={72} stroke="#F59E0B" strokeDasharray="4 4" />
                <Bar yAxisId="left" dataKey="total_premium" name="Earned Premium" fill="#1D4ED8" radius={[4, 4, 0, 0]} barSize={32} isAnimationActive={false} />
                <Bar yAxisId="left" dataKey="total_incurred" name="Incurred Claims" fill="#0F172A" radius={[4, 4, 0, 0]} barSize={32} isAnimationActive={false} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="loss_ratio_pct"
                  name="Loss Ratio (%)"
                  stroke="#E11D48"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#E11D48", strokeWidth: 2, stroke: "#fff" }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Policy Type Loss Ratio */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Loss Ratio by Policy Type {selectedYear ? `(${selectedYear})` : "(2022–2024)"}
              </h2>
              <p className="text-xs text-slate-500">
                Dashed line marks 100% claims break-even before expenses
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={policy_type_breakdown}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, (max: number) => Math.max(115, Math.ceil(max / 10) * 10)]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="policy_type"
                  width={70}
                  tick={{ fontSize: 12, fontWeight: 600, fill: "#0F172A" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number) => [`${value.toFixed(2)}%`, "Loss Ratio"]}
                  contentStyle={{ borderRadius: "10px", borderColor: "#E2E8F0", fontSize: "12px" }}
                />
                <ReferenceLine x={100} stroke="#BE123C" strokeDasharray="4 4" />
                <ReferenceLine x={72} stroke="#D97706" strokeDasharray="3 3" />
                <Bar dataKey="loss_ratio_pct" radius={[0, 5, 5, 0]} barSize={22} isAnimationActive={false}>
                  {policy_type_breakdown.map((entry) => (
                    <Cell
                      key={entry.policy_type}
                      fill={
                        entry.loss_ratio_pct >= 100
                          ? "#E11D48"
                          : entry.loss_ratio_pct >= 78
                            ? "#F97316"
                            : entry.loss_ratio_pct >= 70
                              ? "#F59E0B"
                              : "#1D4ED8"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Vehicle Age + Business Type + YoY Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Vehicle Age Loss Ratio */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Vehicle Age Risk Profile {selectedYear ? `(${selectedYear})` : "(All Years)"}
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Includes sample-size credibility indicators to prevent overreacting to small cells
          </p>
          <div className="space-y-2.5">
            {sortedVehicleAges.map((item) => {
              const barWidth = Math.min(100, (item.loss_ratio_pct / 130) * 100);
              return (
                <div key={item.vehicle_age_band} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">{item.vehicle_age_band}</span>
                      <CredibilityBadge tier={item.credibility_tier} />
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-slate-500">{formatNumber(item.policy_records)} pol</span>
                      <span className={lossRatioTone(item.loss_ratio_pct)}>
                        {formatPct(item.loss_ratio_pct)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        item.loss_ratio_pct >= 100
                          ? "bg-rose-600"
                          : item.loss_ratio_pct >= 78
                            ? "bg-orange-500"
                            : "bg-blue-600"
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Business Type & Policy Summary */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Business Channel & Policy Action Summary
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Portfolio (P) vs. New Business (NB) underwriting adequacy and policy-tier classifications
          </p>

          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {business_type_breakdown.map((bt) => (
              <div
                key={bt.business_type}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    {bt.business_type === "P" ? "Portfolio / Renewal (P)" : "New Business (NB)"}
                  </span>
                  <span className={`font-mono text-sm tabular-nums ${lossRatioTone(bt.loss_ratio_pct)}`}>
                    {formatPct(bt.loss_ratio_pct)}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-slate-600">
                  <div>
                    <div className="text-slate-400">Prem / Exp</div>
                    <div className="font-mono font-medium text-slate-800 tabular-nums">
                      {formatCurrency(bt.premium_per_exposure)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Frequency</div>
                    <div className="font-mono font-medium text-slate-800 tabular-nums">
                      {formatFrequency(bt.claim_frequency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Severity</div>
                    <div className="font-mono font-medium text-slate-800 tabular-nums">
                      {formatCurrency(bt.claim_severity)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3 font-medium">Policy</th>
                  <th className="py-2 px-2 text-right font-medium">Share</th>
                  <th className="py-2 px-2 text-right font-medium">Loss Ratio</th>
                  <th className="py-2 pl-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {policy_type_breakdown.map((pt) => (
                  <tr key={pt.policy_type} className="hover:bg-slate-50/70">
                    <td className="py-2 pr-3 font-semibold text-slate-800">{pt.policy_type}</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-600 tabular-nums">
                      {formatPct(pt.exposure_share_pct, 1)}
                    </td>
                    <td className={`py-2 px-2 text-right font-mono tabular-nums ${lossRatioTone(pt.loss_ratio_pct)}`}>
                      {formatPct(pt.loss_ratio_pct)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <ActionBadge action={pt.management_action} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
