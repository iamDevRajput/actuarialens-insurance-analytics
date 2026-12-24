import React from "react";
import { AlertTriangle, Database, RefreshCw } from "lucide-react";

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading analytics data">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-24 rounded-xl border border-slate-200 bg-white p-4">
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="mt-3 h-7 w-32 rounded bg-slate-200" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {Array.from({ length: Math.max(1, rows - 1) }).map((_, i) => (
        <div key={i} className="h-72 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-4 w-44 rounded bg-slate-200" />
          <div className="mt-6 h-52 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = "Unable to load portfolio analytics", message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 p-8 text-center"
  >
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 text-rose-700">
      <AlertTriangle className="h-5 w-5" />
    </div>
    <h3 className="mt-3 text-base font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-600">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry query
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
      <Database className="h-5 w-5" />
    </div>
    <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
