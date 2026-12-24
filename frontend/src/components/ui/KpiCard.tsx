import React from "react";

interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  icon?: React.ReactNode;
}

const DELTA_TONES = {
  positive: "text-emerald-700 bg-emerald-50 border-emerald-200",
  negative: "text-rose-700 bg-rose-50 border-rose-200",
  neutral: "text-slate-600 bg-slate-100 border-slate-200",
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  sublabel,
  delta,
  deltaTone = "neutral",
  icon,
}) => (
  <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300">
    <div className="flex items-start justify-between gap-2">
      <span className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</span>
      {icon && <span className="text-slate-400">{icon}</span>}
    </div>
    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
      <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </span>
      {delta && (
        <span
          className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${DELTA_TONES[deltaTone]}`}
        >
          {delta}
        </span>
      )}
    </div>
    {sublabel && <p className="mt-1.5 text-xs text-slate-500">{sublabel}</p>}
  </div>
);
