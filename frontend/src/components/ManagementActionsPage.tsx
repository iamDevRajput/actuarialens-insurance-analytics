import React, { useMemo, useState } from "react";
import { ArrowDownUp, Download, Filter, X } from "lucide-react";
import type { ManagementAction, SegmentRow, SegmentsResponse } from "../types/portfolio";
import { portfolioApi } from "../api/client";
import { formatCurrency, formatFrequency, formatNumber, formatPct, lossRatioTone } from "../utils/format";
import { ActionBadge, CredibilityBadge } from "./ui/Badges";
import { EmptyState } from "./ui/States";

interface ManagementActionsPageProps {
  data: SegmentsResponse;
  year: number | null;
  policyTypes: string[];
  businessTypes: string[];
  vehicleAgeBands: string[];
  filters: {
    policy_type: string;
    business_type: string;
    vehicle_age_band: string;
    action: string;
    min_records: number;
  };
  onFiltersChange: (next: ManagementActionsPageProps["filters"]) => void;
}

type SortKey = "loss_ratio_pct" | "exposure_share_pct" | "claim_frequency" | "claim_severity" | "policy_records";

export const ManagementActionsPage: React.FC<ManagementActionsPageProps> = ({
  data,
  year,
  policyTypes,
  businessTypes,
  vehicleAgeBands,
  filters,
  onFiltersChange,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>("loss_ratio_pct");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState<SegmentRow | null>(null);

  const actionCounts = useMemo(() => {
    const counts: Record<ManagementAction, number> = { Review: 0, Monitor: 0, Maintain: 0, Grow: 0 };
    data.segments.forEach((s) => {
      counts[s.management_action] += 1;
    });
    return counts;
  }, [data.segments]);

  const sortedSegments = useMemo(() => {
    return [...data.segments].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortAsc ? diff : -diff;
    });
  }, [data.segments, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const exportUrl = portfolioApi.getExportUrl({
    year,
    ...filters,
  });

  return (
    <div className="space-y-5">
      {/* Action Summary Pills */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["Review", "Monitor", "Maintain", "Grow"] as ManagementAction[]).map((action) => (
          <button
            key={action}
            type="button"
            onClick={() =>
              onFiltersChange({ ...filters, action: filters.action === action ? "ALL" : action })
            }
            className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
              filters.action === action
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div>
              <div className={`text-xs font-medium ${filters.action === action ? "text-slate-300" : "text-slate-500"}`}>
                Action: {action}
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {actionCounts[action]}
              </div>
            </div>
            <ActionBadge action={action} />
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              Segment Filters
            </span>

            <select
              aria-label="Filter by policy type"
              value={filters.policy_type}
              onChange={(e) => onFiltersChange({ ...filters, policy_type: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="ALL">All Policy Types</option>
              {policyTypes.map((pt) => (
                <option key={pt} value={pt}>{pt}</option>
              ))}
            </select>

            <select
              aria-label="Filter by business type"
              value={filters.business_type}
              onChange={(e) => onFiltersChange({ ...filters, business_type: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="ALL">All Business Types</option>
              {businessTypes.map((bt) => (
                <option key={bt} value={bt}>{bt}</option>
              ))}
            </select>

            <select
              aria-label="Filter by vehicle age band"
              value={filters.vehicle_age_band}
              onChange={(e) => onFiltersChange({ ...filters, vehicle_age_band: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="ALL">All Vehicle Ages</option>
              {vehicleAgeBands.map((va) => (
                <option key={va} value={va}>{va}</option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <span>Min policies:</span>
              <input
                type="number"
                min={1}
                max={10000}
                value={filters.min_records}
                onChange={(e) =>
                  onFiltersChange({ ...filters, min_records: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-20 rounded-lg border border-slate-300 px-2 py-1 font-mono text-xs text-slate-800"
              />
            </label>
          </div>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV ({data.total_matching_segments})
          </a>
        </div>
      </div>

      {/* Table */}
      {sortedSegments.length === 0 ? (
        <EmptyState
          title="No underwriting segments match the active filters"
          description="Try lowering the minimum policy count or clearing one of the segment dimension filters."
          actionLabel="Reset segment filters"
          onAction={() =>
            onFiltersChange({
              policy_type: "ALL",
              business_type: "ALL",
              vehicle_age_band: "ALL",
              action: "ALL",
              min_records: 1,
            })
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Policy</th>
                  <th className="px-3 py-3 font-medium">Biz</th>
                  <th className="px-3 py-3 font-medium">Vehicle Age</th>
                  <th className="px-3 py-3 font-medium">Driver Age</th>
                  <th className="px-3 py-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("policy_records")} className="inline-flex items-center gap-1 hover:text-slate-900">
                      Policies <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("exposure_share_pct")} className="inline-flex items-center gap-1 hover:text-slate-900">
                      Exp Share <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("claim_frequency")} className="inline-flex items-center gap-1 hover:text-slate-900">
                      Freq <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("claim_severity")} className="inline-flex items-center gap-1 hover:text-slate-900">
                      Severity <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("loss_ratio_pct")} className="inline-flex items-center gap-1 hover:text-slate-900">
                      Loss Ratio <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium">Credibility</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedSegments.slice(0, 100).map((seg, idx) => (
                  <tr
                    key={`${seg.policy_type}-${seg.business_type}-${seg.vehicle_age_band}-${seg.driver_age_band}-${idx}`}
                    onClick={() => setSelectedSegment(seg)}
                    className="cursor-pointer transition hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{seg.policy_type}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{seg.business_type}</td>
                    <td className="px-3 py-2.5 text-slate-700">{seg.vehicle_age_band}</td>
                    <td className="px-3 py-2.5 text-slate-700">{seg.driver_age_band}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatNumber(seg.policy_records)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {formatPct(seg.exposure_share_pct, 2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatFrequency(seg.claim_frequency)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatCurrency(seg.claim_severity)}
                    </td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${lossRatioTone(seg.loss_ratio_pct)}`}>
                      {formatPct(seg.loss_ratio_pct)}
                    </td>
                    <td className="px-3 py-2.5">
                      <CredibilityBadge tier={seg.credibility_tier} score={seg.credibility_score} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <ActionBadge action={seg.management_action} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sortedSegments.length > 100 && (
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
              Showing top 100 of {sortedSegments.length} segments. Use CSV export to download all rows.
            </div>
          )}
        </div>
      )}

      {/* Detail Modal / Drawer */}
      {selectedSegment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Segment diagnostic details"
        >
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Underwriting Cell Drilldown
                </span>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedSegment.policy_type} · {selectedSegment.business_type}
                </h3>
                <p className="text-xs text-slate-500">
                  Vehicle {selectedSegment.vehicle_age_band} · Driver {selectedSegment.driver_age_band}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSegment(null)}
                aria-label="Close drilldown"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <div className="text-xs text-slate-500">Recommended Action</div>
                  <div className="mt-1">
                    <ActionBadge action={selectedSegment.management_action} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Statistical Credibility</div>
                  <div className="mt-1">
                    <CredibilityBadge
                      tier={selectedSegment.credibility_tier}
                      score={selectedSegment.credibility_score}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  ["Policy Records", formatNumber(selectedSegment.policy_records)],
                  ["Exposure Share", formatPct(selectedSegment.exposure_share_pct)],
                  ["Earned Premium", formatCurrency(selectedSegment.total_premium)],
                  ["Incurred Claims", formatCurrency(selectedSegment.total_incurred)],
                  ["Claim Frequency", formatFrequency(selectedSegment.claim_frequency)],
                  ["Claim Severity", formatCurrency(selectedSegment.claim_severity)],
                  ["Premium / Exposure", formatCurrency(selectedSegment.premium_per_exposure)],
                  ["Loss Ratio", formatPct(selectedSegment.loss_ratio_pct)],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-lg border border-slate-200 p-3">
                    <div className="text-slate-500">{label}</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
