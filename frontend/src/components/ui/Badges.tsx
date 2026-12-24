import React from "react";
import type { CredibilityTier, ManagementAction } from "../../types/portfolio";

const ACTION_STYLES: Record<ManagementAction, string> = {
  Grow: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Maintain: "bg-sky-50 text-sky-800 border-sky-200",
  Monitor: "bg-amber-50 text-amber-800 border-amber-200",
  Review: "bg-rose-50 text-rose-800 border-rose-200",
};

const ACTION_DOTS: Record<ManagementAction, string> = {
  Grow: "bg-emerald-500",
  Maintain: "bg-sky-500",
  Monitor: "bg-amber-500",
  Review: "bg-rose-500",
};

export const ActionBadge: React.FC<{ action: ManagementAction }> = ({ action }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${ACTION_STYLES[action]}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${ACTION_DOTS[action]}`} aria-hidden="true" />
    {action}
  </span>
);

const CREDIBILITY_STYLES: Record<CredibilityTier, string> = {
  "Full Credibility": "bg-slate-100 text-slate-700 border-slate-200",
  "Partial Credibility": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Low Credibility": "bg-orange-50 text-orange-800 border-orange-200",
};

export const CredibilityBadge: React.FC<{ tier: CredibilityTier; score?: number }> = ({ tier, score }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${CREDIBILITY_STYLES[tier]}`}
    title={score !== undefined ? `Actuarial credibility Z = ${score.toFixed(2)}` : tier}
  >
    {tier}
    {score !== undefined && <span className="font-mono opacity-75">({score.toFixed(2)})</span>}
  </span>
);
