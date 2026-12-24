export function formatCurrency(value: number, compact = false): string {
  if (!Number.isFinite(value)) return "£0";
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}£${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}£${(abs / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatNumber(value: number, compact = false): string {
  if (!Number.isFinite(value)) return "0";
  if (compact) {
    if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
    if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-GB").format(Math.round(value));
}

export function formatPct(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(decimals)}%`;
}

export function formatFrequency(value: number): string {
  if (!Number.isFinite(value)) return "0.000";
  return value.toFixed(3);
}

export const POLICY_LABELS: Record<string, string> = {
  CC: "Comprehensive Core (CC)",
  COMP_E: "Comprehensive Enhanced (COMP_E)",
  COMP_N: "Comprehensive New (COMP_N)",
  TPG: "Third Party & Glass (TPG)",
  TP: "Third Party Only (TP)",
};

export const BUSINESS_LABELS: Record<string, string> = {
  P: "Portfolio / Renewal (P)",
  NB: "New Business (NB)",
};

export function lossRatioTone(lr: number): string {
  if (lr >= 100) return "text-rose-700 font-semibold";
  if (lr >= 78) return "text-rose-600 font-semibold";
  if (lr >= 70) return "text-amber-700 font-medium";
  return "text-emerald-700 font-medium";
}
