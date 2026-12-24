import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Database,
  Menu,
  ShieldCheck,
  Sliders,
  Table2,
  X,
} from "lucide-react";
import { portfolioApi } from "./api/client";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ErrorState, LoadingSkeleton } from "./components/ui/States";
import type {
  ActiveTab,
  DataQualityResponse,
  OverviewResponse,
  RiskMatrixResponse,
  SegmentsResponse,
} from "./types/portfolio";

const OverviewPage = lazy(() =>
  import("./components/OverviewPage").then((m) => ({ default: m.OverviewPage }))
);
const RiskAnalysisPage = lazy(() =>
  import("./components/RiskAnalysisPage").then((m) => ({ default: m.RiskAnalysisPage }))
);
const ManagementActionsPage = lazy(() =>
  import("./components/ManagementActionsPage").then((m) => ({ default: m.ManagementActionsPage }))
);
const SimulatorPage = lazy(() =>
  import("./components/SimulatorPage").then((m) => ({ default: m.SimulatorPage }))
);
const DataPipelinePage = lazy(() =>
  import("./components/DataPipelinePage").then((m) => ({ default: m.DataPipelinePage }))
);

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
  { id: "overview", label: "Executive Overview", shortLabel: "Overview", icon: <BarChart3 className="h-4 w-4" /> },
  { id: "risk", label: "Risk & Claims Drivers", shortLabel: "Risk Drivers", icon: <Activity className="h-4 w-4" /> },
  { id: "actions", label: "Management Actions", shortLabel: "Actions", icon: <Table2 className="h-4 w-4" /> },
  { id: "simulator", label: "Rate Simulator", shortLabel: "Simulator", icon: <Sliders className="h-4 w-4" /> },
  { id: "pipeline", label: "Data Quality & SQL", shortLabel: "Pipeline", icon: <Database className="h-4 w-4" /> },
];

const VALID_TABS: ActiveTab[] = ["overview", "risk", "actions", "simulator", "pipeline"];

function getInitialTab(): ActiveTab {
  const param = new URLSearchParams(window.location.search).get("tab") as ActiveTab | null;
  return param && VALID_TABS.includes(param) ? param : "overview";
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(getInitialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const selectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", url.toString());
  }, []);

  // Global Filters
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [overviewPolicy, setOverviewPolicy] = useState<string>("ALL");
  const [overviewBiz, setOverviewBiz] = useState<string>("ALL");
  const [riskPolicyType, setRiskPolicyType] = useState<string>("ALL");
  const [segmentFilters, setSegmentFilters] = useState({
    policy_type: "ALL",
    business_type: "ALL",
    vehicle_age_band: "ALL",
    action: "ALL",
    min_records: 5,
  });

  // Data States
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [riskMatrix, setRiskMatrix] = useState<RiskMatrixResponse | null>(null);
  const [segments, setSegments] = useState<SegmentsResponse | null>(null);
  const [audit, setAudit] = useState<DataQualityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const loadOverviewAndAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, dq] = await Promise.all([
        portfolioApi.getOverview({
          year: selectedYear,
          policy_type: overviewPolicy,
          business_type: overviewBiz,
        }),
        portfolioApi.getDataQuality(),
      ]);
      setOverview(ov);
      setAudit(dq);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portfolio analytics");
    } finally {
      setLoading(false);
    }
  }, [selectedYear, overviewPolicy, overviewBiz, dataVersion]);

  useEffect(() => {
    loadOverviewAndAudit();
  }, [loadOverviewAndAudit]);

  const effectiveYear =
    selectedYear ??
    (overview?.kpis.available_years[overview.kpis.available_years.length - 1] || 2024);

  useEffect(() => {
    if (activeTab !== "risk") return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    portfolioApi
      .getRiskMatrix({ year: effectiveYear, policy_type: riskPolicyType })
      .then((res) => {
        if (!cancelled) setRiskMatrix(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load risk matrix");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, effectiveYear, riskPolicyType, dataVersion]);

  useEffect(() => {
    if (activeTab !== "actions") return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    portfolioApi
      .getSegments({ year: effectiveYear, ...segmentFilters })
      .then((res) => {
        if (!cancelled) setSegments(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load segment matrix");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, effectiveYear, segmentFilters, dataVersion]);

  const handleDatasetUpdated = (nextAudit: DataQualityResponse) => {
    setAudit(nextAudit);
    setDataVersion((v) => v + 1);
  };

  const availableYears = overview?.kpis.available_years ?? [2022, 2023, 2024];
  const policyTypes = overview?.kpis.policy_types ?? ["CC", "COMP_E", "COMP_N", "TPG", "TP"];
  const businessTypes = overview?.kpis.business_types ?? ["P", "NB"];
  const vehicleAgeBands = overview?.kpis.vehicle_age_bands ?? [];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F7F8FA] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                  ActuariaLens
                </h1>
                <span className="hidden rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700 sm:inline-block">
                  MOTOR PORTFOLIO ANALYTICS
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                DuckDB Actuarial Pipeline · Underwriting Risk & Rate Simulator
              </p>
            </div>
          </div>

          {/* Global Scope Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select reporting year"
              value={selectedYear === null ? "ALL" : String(selectedYear)}
              onChange={(e) => setSelectedYear(e.target.value === "ALL" ? null : Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">2022–2024 (All Years)</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  Year {yr}
                </option>
              ))}
            </select>

            {activeTab === "overview" && (
              <>
                <select
                  aria-label="Filter overview by policy type"
                  value={overviewPolicy}
                  onChange={(e) => setOverviewPolicy(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Policies</option>
                  {policyTypes.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter overview by business type"
                  value={overviewBiz}
                  onChange={(e) => setOverviewBiz(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Channels</option>
                  {businessTypes.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        {/* Desktop Tab Navigation */}
        <nav aria-label="Primary sections" className="hidden border-t border-slate-100 bg-slate-50/70 lg:block">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 px-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-blue-700 text-blue-700 bg-white"
                      : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav aria-label="Mobile sections" className="border-t border-slate-200 bg-white px-4 py-2 lg:hidden">
            <div className="grid grid-cols-1 gap-1">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                      active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        <ErrorBoundary>
          {error ? (
            <ErrorState message={error} onRetry={loadOverviewAndAudit} />
          ) : (
            <Suspense fallback={<LoadingSkeleton />}>
              {activeTab === "overview" && (
                loading || !overview ? (
                  <LoadingSkeleton rows={3} />
                ) : (
                  <OverviewPage data={overview} selectedYear={selectedYear} />
                )
              )}

              {activeTab === "risk" && (
                loading || !riskMatrix ? (
                  <LoadingSkeleton rows={3} />
                ) : (
                  <RiskAnalysisPage
                    data={riskMatrix}
                    selectedPolicyType={riskPolicyType}
                    onSelectPolicyType={setRiskPolicyType}
                  />
                )
              )}

              {activeTab === "actions" && (
                loading || !segments ? (
                  <LoadingSkeleton rows={3} />
                ) : (
                  <ManagementActionsPage
                    data={segments}
                    year={effectiveYear}
                    policyTypes={policyTypes}
                    businessTypes={businessTypes}
                    vehicleAgeBands={vehicleAgeBands}
                    filters={segmentFilters}
                    onFiltersChange={setSegmentFilters}
                  />
                )
              )}

              {activeTab === "simulator" && (
                <SimulatorPage baseYear={effectiveYear} policyTypes={policyTypes} />
              )}

              {activeTab === "pipeline" && audit && (
                <DataPipelinePage audit={audit} onDatasetUpdated={handleDatasetUpdated} />
              )}
            </Suspense>
          )}
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/70 py-4 text-center text-xs text-slate-500">
        ActuariaLens · Built by <span className="font-semibold text-slate-700">Dev Rajput</span> · Powered by DuckDB, FastAPI & React
      </footer>
    </div>
  );
}

export default App;
