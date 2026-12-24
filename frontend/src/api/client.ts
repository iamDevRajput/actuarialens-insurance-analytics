import type {
  DataQualityResponse,
  OverviewResponse,
  RiskMatrixResponse,
  SegmentsResponse,
  SimulationRequest,
  SimulationResponse,
} from "../types/portfolio";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // Ignore JSON parse fallback
    }
    throw new ApiError(detail, response.status);
  }

  return response.json() as Promise<T>;
}

function toQueryString(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "" && val !== "ALL") {
      sp.set(key, String(val));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const portfolioApi = {
  getOverview: (params: { year?: number | null; policy_type?: string; business_type?: string }) =>
    requestJson<OverviewResponse>(`/portfolio/overview${toQueryString(params)}`),

  getRiskMatrix: (params: { year: number; policy_type?: string }) =>
    requestJson<RiskMatrixResponse>(`/portfolio/risk-matrix${toQueryString(params)}`),

  getSegments: (params: {
    year?: number | null;
    policy_type?: string;
    business_type?: string;
    vehicle_age_band?: string;
    action?: string;
    min_records?: number;
  }) => requestJson<SegmentsResponse>(`/portfolio/segments${toQueryString(params)}`),

  getExportUrl: (params: {
    year?: number | null;
    policy_type?: string;
    business_type?: string;
    vehicle_age_band?: string;
    action?: string;
    min_records?: number;
  }) => `${API_BASE}/portfolio/export${toQueryString(params)}`,

  getDataQuality: () => requestJson<DataQualityResponse>("/portfolio/data-quality"),

  uploadCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return requestJson<DataQualityResponse>("/portfolio/upload", {
      method: "POST",
      body: formData,
    });
  },

  resetBenchmark: () =>
    requestJson<DataQualityResponse>("/portfolio/reset", {
      method: "POST",
    }),

  runSimulation: (payload: SimulationRequest) =>
    requestJson<SimulationResponse>("/simulator/reprice", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
